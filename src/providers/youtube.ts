import type { ChannelInfo, Video, VideoCategory, VideoPage } from '../../shared/types'
import { apiGet } from '../lib/api'
import { fetchComposite, type SubFeed } from '../lib/compositeFeed'
import type { ProviderContext, VideoSourceProvider } from './types'

function yt<T>(params: Record<string, string | undefined>, signal?: AbortSignal) {
  return apiGet<T>('/api/youtube', params, signal)
}

export function resolveChannel(q: string, signal?: AbortSignal): Promise<ChannelInfo> {
  return yt<ChannelInfo>({ op: 'channel', q }, signal)
}

export function fetchCategories(region: string, signal?: AbortSignal): Promise<VideoCategory[]> {
  return yt<VideoCategory[]>({ op: 'categories', region }, signal)
}

async function composite(feeds: SubFeed[], pageToken: string | undefined, signal?: AbortSignal): Promise<VideoPage> {
  const r = await fetchComposite(feeds, pageToken, signal)
  if (r.items.length === 0 && r.errors.length > 0) throw r.errors[0].error
  return { items: r.items, nextPageToken: r.nextPageToken }
}

function channelFeeds(ctx: ProviderContext, kind: 'short' | 'long'): SubFeed[] {
  return ctx.state.youtube.channels.map((c) => ({
    key: `ch:${c.id}`,
    fetch: (token, signal) => yt<VideoPage>({ op: 'uploads', playlistId: c.uploadsPlaylistId, kind, pageToken: token }, signal),
  }))
}

export const youtubeProvider: VideoSourceProvider = {
  id: 'youtube',
  name: 'YouTube',
  description: 'Vídeos públicos do YouTube via YouTube Data API v3, reproduzidos no player oficial.',
  capabilities: { shorts: true, long: true, search: true, pagination: true, metadata: true, related: true },
  playback: 'Player oficial do YouTube incorporado (IFrame Player API).',
  limitations: [
    'Requer a variável YOUTUBE_API_KEY configurada no servidor.',
    'A API tem cota diária (10.000 unidades no plano padrão); cada busca consome 100 unidades.',
    'Somente vídeos que o autor permite incorporar são exibidos.',
    'Curtidas ficam na Nexora e não são enviadas ao YouTube.',
    'Shorts são identificados pela duração (até 3 minutos).',
  ],
  requiresServerConfig: 'youtube',

  fetchShorts(ctx, pageToken) {
    const topics = ctx.state.youtube.topics.length ? ctx.state.youtube.topics : ['#shorts']
    const feeds: SubFeed[] = [
      ...channelFeeds(ctx, 'short'),
      ...topics.map((t) => ({
        key: `q:${t}`,
        fetch: (token: string | undefined, signal?: AbortSignal) =>
          yt<VideoPage>({ op: 'search', kind: 'short', q: t, region: ctx.state.settings.region, pageToken: token }, signal),
      })),
    ]
    return composite(feeds, pageToken, ctx.signal)
  },

  fetchLong(ctx, query, pageToken) {
    const region = ctx.state.settings.region
    if (query.query || (query.duration && query.duration !== 'any') || (query.order && query.order !== 'relevance')) {
      return yt<VideoPage>(
        { op: 'search', kind: 'long', q: query.query, category: query.category, duration: query.duration, order: query.order, region, pageToken },
        ctx.signal,
      )
    }
    if (query.category) {
      return yt<VideoPage>({ op: 'trending', region, category: query.category, pageToken }, ctx.signal)
    }
    const feeds: SubFeed[] = [
      ...channelFeeds(ctx, 'long'),
      { key: 'trending', fetch: (token, signal) => yt<VideoPage>({ op: 'trending', region, pageToken: token }, signal) },
    ]
    return composite(feeds, pageToken, ctx.signal)
  },

  search(ctx, q, kind, pageToken) {
    return yt<VideoPage>({ op: 'search', q, kind, region: ctx.state.settings.region, pageToken }, ctx.signal)
  },

  related(ctx, video: Video) {
    if (!video.channelId) return Promise.resolve({ items: [] })
    return yt<VideoPage>(
      { op: 'search', channelId: video.channelId, kind: video.kind, order: 'date', region: ctx.state.settings.region },
      ctx.signal,
    ).then((p) => ({ items: p.items.filter((v) => v.id !== video.id) }))
  },

  async getVideo(ctx, externalId) {
    const page = await yt<VideoPage>({ op: 'videos', ids: externalId }, ctx.signal)
    return page.items[0] ?? null
  },
}
