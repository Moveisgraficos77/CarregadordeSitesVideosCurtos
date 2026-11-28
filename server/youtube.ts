import { z } from 'zod'
import { parseIsoDuration, SHORT_MAX_SECONDS } from '../shared/duration.js'
import type { ChannelInfo, Video, VideoCategory, VideoPage } from '../shared/types.js'
import { clientIp, errorResponse, HttpError, json, RateLimiter, TtlCache } from './http.js'

const API = 'https://www.googleapis.com/youtube/v3'
const limiter = new RateLimiter(90, 60_000)
const cache = new TtlCache<unknown>(800)

const regionSchema = z
  .string()
  .regex(/^[A-Z]{2}$/)
  .default('BR')
const pageTokenSchema = z
  .string()
  .regex(/^[\w-]{1,64}$/)
  .optional()
const querySchema = z.string().trim().min(1).max(120)

const opSchema = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('trending'),
    region: regionSchema,
    category: z.string().regex(/^\d{1,3}$/).optional(),
    pageToken: pageTokenSchema,
  }),
  z.object({
    op: z.literal('search'),
    q: querySchema.optional(),
    kind: z.enum(['short', 'long', 'any']).default('any'),
    order: z.enum(['relevance', 'date', 'viewCount', 'rating']).default('relevance'),
    duration: z.enum(['any', 'medium', 'long']).default('any'),
    category: z.string().regex(/^\d{1,3}$/).optional(),
    channelId: z.string().regex(/^UC[\w-]{22}$/).optional(),
    region: regionSchema,
    pageToken: pageTokenSchema,
  }),
  z.object({
    op: z.literal('channel'),
    q: z.string().trim().min(2).max(200),
  }),
  z.object({
    op: z.literal('uploads'),
    playlistId: z.string().regex(/^UU[\w-]{22}$/),
    kind: z.enum(['short', 'long', 'any']).default('any'),
    pageToken: pageTokenSchema,
  }),
  z.object({
    op: z.literal('videos'),
    ids: z
      .string()
      .regex(/^[\w-]{11}(,[\w-]{11}){0,49}$/),
  }),
  z.object({
    op: z.literal('categories'),
    region: regionSchema,
  }),
])

type Op = z.infer<typeof opSchema>

interface YtThumbs {
  [k: string]: { url: string; width?: number; height?: number } | undefined
}
interface YtVideo {
  id: string
  snippet?: {
    title: string
    description?: string
    channelTitle: string
    channelId: string
    publishedAt: string
    thumbnails?: YtThumbs
    categoryId?: string
  }
  contentDetails?: { duration?: string }
  statistics?: { viewCount?: string }
  status?: { embeddable?: boolean; privacyStatus?: string }
}

function bestThumb(t: YtThumbs | undefined, id: string): string {
  return (
    t?.maxres?.url ?? t?.standard?.url ?? t?.high?.url ?? t?.medium?.url ?? t?.default?.url ??
    `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
  )
}

export function mapVideo(v: YtVideo): Video | null {
  if (!v.snippet) return null
  if (v.status?.privacyStatus && v.status.privacyStatus === 'private') return null
  const durationSec = parseIsoDuration(v.contentDetails?.duration)
  const isShort = durationSec !== undefined && durationSec > 0 && durationSec <= SHORT_MAX_SECONDS
  return {
    id: `youtube:youtube:${v.id}`,
    provider: 'youtube',
    platform: 'youtube',
    externalId: v.id,
    title: v.snippet.title,
    description: v.snippet.description?.slice(0, 1200),
    channelTitle: v.snippet.channelTitle,
    channelId: v.snippet.channelId,
    thumbnail: bestThumb(v.snippet.thumbnails, v.id),
    durationSec,
    publishedAt: v.snippet.publishedAt,
    viewCount: v.statistics?.viewCount ? Number(v.statistics.viewCount) : undefined,
    originalUrl: isShort ? `https://www.youtube.com/shorts/${v.id}` : `https://www.youtube.com/watch?v=${v.id}`,
    kind: isShort ? 'short' : 'long',
    embeddable: v.status?.embeddable !== false,
  }
}

export interface YoutubeDeps {
  apiKey: string | undefined
  fetchImpl?: typeof fetch
}

async function yt<T>(deps: YoutubeDeps, path: string, params: Record<string, string | undefined>, signal?: AbortSignal): Promise<T> {
  const url = new URL(`${API}/${path}`)
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') url.searchParams.set(k, v)
  url.searchParams.set('key', deps.apiKey!)
  const res = await (deps.fetchImpl ?? fetch)(url, { signal, headers: { accept: 'application/json' } })
  if (!res.ok) {
    let reason = ''
    try {
      const body = (await res.json()) as { error?: { errors?: { reason?: string }[]; message?: string } }
      reason = body.error?.errors?.[0]?.reason ?? ''
    } catch {
      /* ignora corpo inválido */
    }
    if (reason === 'quotaExceeded' || reason === 'dailyLimitExceeded') {
      throw new HttpError(429, 'QUOTA_EXCEEDED', 'A cota diária da YouTube Data API foi atingida. Tente novamente mais tarde.')
    }
    if (res.status === 400 && (reason === 'keyInvalid' || reason === 'badRequest')) {
      throw new HttpError(502, 'YOUTUBE_KEY_INVALID', 'A chave da YouTube Data API é inválida ou não tem permissão.')
    }
    if (res.status === 403) {
      throw new HttpError(502, 'YOUTUBE_FORBIDDEN', 'A YouTube Data API recusou a requisição. Verifique a chave e as restrições.')
    }
    if (res.status === 404) throw new HttpError(404, 'NOT_FOUND', 'Conteúdo não encontrado no YouTube.')
    throw new HttpError(502, 'YOUTUBE_ERROR', `Falha ao consultar o YouTube (${res.status}).`)
  }
  return (await res.json()) as T
}

async function videoDetails(deps: YoutubeDeps, ids: string[]): Promise<Video[]> {
  if (ids.length === 0) return []
  const data = await yt<{ items: YtVideo[] }>(deps, 'videos', {
    part: 'snippet,contentDetails,statistics,status',
    id: ids.join(','),
    maxResults: '50',
  })
  const byId = new Map(data.items.map((v) => [v.id, v]))
  return ids
    .map((id) => byId.get(id))
    .filter((v): v is YtVideo => Boolean(v))
    .map(mapVideo)
    .filter((v): v is Video => v !== null && v.embeddable)
}

function filterKind(items: Video[], kind: 'short' | 'long' | 'any'): Video[] {
  return kind === 'any' ? items : items.filter((v) => v.kind === kind)
}

export async function runOp(deps: YoutubeDeps, op: Op): Promise<{ data: unknown; ttl: number }> {
  switch (op.op) {
    case 'trending': {
      const data = await yt<{ items: YtVideo[]; nextPageToken?: string }>(deps, 'videos', {
        part: 'snippet,contentDetails,statistics,status',
        chart: 'mostPopular',
        regionCode: op.region,
        videoCategoryId: op.category,
        maxResults: '24',
        pageToken: op.pageToken,
      })
      const items = data.items.map(mapVideo).filter((v): v is Video => v !== null && v.embeddable)
      const page: VideoPage = { items, nextPageToken: data.nextPageToken }
      return { data: page, ttl: 1800 }
    }
    case 'search': {
      const videoDuration = op.kind === 'short' ? 'short' : op.kind === 'long' ? (op.duration === 'any' ? 'medium' : op.duration) : undefined
      const q = op.q ?? (op.kind === 'short' && !op.channelId ? '#shorts' : undefined)
      const data = await yt<{ items: { id: { videoId?: string } }[]; nextPageToken?: string }>(deps, 'search', {
        part: 'id',
        type: 'video',
        videoEmbeddable: 'true',
        safeSearch: 'moderate',
        q,
        order: op.order,
        videoDuration,
        videoCategoryId: op.category,
        channelId: op.channelId,
        regionCode: op.region,
        relevanceLanguage: op.region === 'BR' || op.region === 'PT' ? 'pt' : undefined,
        maxResults: '20',
        pageToken: op.pageToken,
      })
      const ids = data.items.map((i) => i.id.videoId).filter((id): id is string => Boolean(id))
      const items = filterKind(await videoDetails(deps, ids), op.kind)
      const page: VideoPage = { items, nextPageToken: data.nextPageToken }
      return { data: page, ttl: 900 }
    }
    case 'channel': {
      const raw = op.q.trim()
      let params: Record<string, string>
      const idMatch = /(UC[\w-]{22})/.exec(raw)
      const handleMatch = /@([\w.-]{3,100})/.exec(raw)
      if (idMatch) params = { id: idMatch[1] }
      else if (handleMatch) params = { forHandle: handleMatch[1] }
      else if (/^[\w.-]{3,100}$/.test(raw)) params = { forHandle: raw }
      else throw new HttpError(400, 'INVALID_CHANNEL', 'Informe o @nome, o link ou o ID (UC...) do canal.')
      const data = await yt<{
        items?: {
          id: string
          snippet: { title: string; customUrl?: string; thumbnails?: YtThumbs }
          contentDetails: { relatedPlaylists: { uploads: string } }
        }[]
      }>(deps, 'channels', { part: 'snippet,contentDetails', ...params })
      const c = data.items?.[0]
      if (!c) throw new HttpError(404, 'CHANNEL_NOT_FOUND', 'Canal não encontrado no YouTube.')
      const info: ChannelInfo = {
        id: c.id,
        title: c.snippet.title,
        handle: c.snippet.customUrl,
        thumbnail: c.snippet.thumbnails?.medium?.url ?? c.snippet.thumbnails?.default?.url ?? '',
        uploadsPlaylistId: c.contentDetails.relatedPlaylists.uploads,
      }
      return { data: info, ttl: 86400 }
    }
    case 'uploads': {
      const data = await yt<{ items: { contentDetails: { videoId: string } }[]; nextPageToken?: string }>(deps, 'playlistItems', {
        part: 'contentDetails',
        playlistId: op.playlistId,
        maxResults: '25',
        pageToken: op.pageToken,
      })
      const ids = data.items.map((i) => i.contentDetails.videoId)
      const items = filterKind(await videoDetails(deps, ids), op.kind)
      const page: VideoPage = { items, nextPageToken: data.nextPageToken }
      return { data: page, ttl: 600 }
    }
    case 'videos': {
      const items = await videoDetails(deps, op.ids.split(','))
      return { data: { items } satisfies VideoPage, ttl: 3600 }
    }
    case 'categories': {
      const data = await yt<{ items: { id: string; snippet: { title: string; assignable: boolean } }[] }>(deps, 'videoCategories', {
        part: 'snippet',
        regionCode: op.region,
        hl: 'pt_BR',
      })
      const cats: VideoCategory[] = data.items.filter((c) => c.snippet.assignable).map((c) => ({ id: c.id, title: c.snippet.title }))
      return { data: cats, ttl: 86400 }
    }
  }
}

/** Handler HTTP (Web Request/Response) usado pela função da Vercel e pelo servidor de desenvolvimento. */
export async function handleYoutube(request: Request, deps: YoutubeDeps): Promise<Response> {
  try {
    if (request.method !== 'GET') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Use GET.')
    if (!deps.apiKey) {
      throw new HttpError(503, 'YOUTUBE_NOT_CONFIGURED', 'A integração com o YouTube ainda não foi configurada (YOUTUBE_API_KEY).')
    }
    if (!limiter.check(clientIp(request))) {
      throw new HttpError(429, 'RATE_LIMITED', 'Muitas requisições. Aguarde alguns segundos.')
    }
    const params = Object.fromEntries(new URL(request.url).searchParams)
    const parsed = opSchema.safeParse(params)
    if (!parsed.success) throw new HttpError(400, 'INVALID_REQUEST', 'Parâmetros inválidos.')
    const key = JSON.stringify(parsed.data)
    const cached = cache.get(key) as { data: unknown; ttl: number } | undefined
    if (cached) return json(cached.data, { cacheSeconds: cached.ttl })
    const result = await runOp(deps, parsed.data)
    cache.set(key, result, result.ttl * 1000)
    return json(result.data, { cacheSeconds: result.ttl })
  } catch (err) {
    return errorResponse(err)
  }
}
