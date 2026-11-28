import { z } from 'zod'
import { parseVideoLink } from '../shared/links.js'
import type { OEmbedInfo } from '../shared/types.js'
import { clientIp, errorResponse, HttpError, json, RateLimiter, TtlCache } from './http.js'

const limiter = new RateLimiter(60, 60_000)
const cache = new TtlCache<OEmbedInfo>(500)

/** Apenas endpoints oEmbed oficiais e conhecidos (evita SSRF). */
const ENDPOINTS = {
  youtube: (u: string) => `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(u)}`,
  vimeo: (u: string) => `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(u)}`,
  tiktok: (u: string) => `https://www.tiktok.com/oembed?url=${encodeURIComponent(u)}`,
} as const

export async function handleOEmbed(request: Request, fetchImpl: typeof fetch = fetch): Promise<Response> {
  try {
    if (request.method !== 'GET') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Use GET.')
    if (!limiter.check(clientIp(request))) throw new HttpError(429, 'RATE_LIMITED', 'Muitas requisições.')
    const url = z.string().url().max(500).safeParse(new URL(request.url).searchParams.get('url'))
    if (!url.success) throw new HttpError(400, 'INVALID_URL', 'Link inválido.')
    const link = parseVideoLink(url.data)
    if (!link || link.platform === 'file') {
      throw new HttpError(400, 'UNSUPPORTED_LINK', 'Este link não é de um vídeo com player oficial suportado.')
    }
    const cached = cache.get(link.originalUrl)
    if (cached) return json(cached, { cacheSeconds: 86400 })
    const res = await fetchImpl(ENDPOINTS[link.platform](link.originalUrl), { headers: { accept: 'application/json' } })
    if (res.status === 401 || res.status === 403) {
      throw new HttpError(403, 'EMBED_NOT_ALLOWED', 'O autor deste vídeo não permite incorporação.')
    }
    if (!res.ok) throw new HttpError(404, 'NOT_FOUND', 'Vídeo não encontrado ou indisponível.')
    const body = (await res.json()) as { title?: string; author_name?: string; thumbnail_url?: string }
    const info: OEmbedInfo = {
      title: String(body.title ?? 'Vídeo').slice(0, 300),
      authorName: String(body.author_name ?? '').slice(0, 200),
      thumbnail: typeof body.thumbnail_url === 'string' && body.thumbnail_url.startsWith('https://') ? body.thumbnail_url : '',
    }
    cache.set(link.originalUrl, info, 86400_000)
    return json(info, { cacheSeconds: 86400 })
  } catch (err) {
    return errorResponse(err)
  }
}
