import { parseVideoLink } from '../../shared/links'
import type { OEmbedInfo, Video, VideoKind } from '../../shared/types'
import { apiGet } from '../lib/api'
import { localSearch, paginate } from './localFilter'
import type { VideoSourceProvider } from './types'

/** Cria um vídeo a partir de um link individual informado pelo usuário. */
export async function videoFromLink(raw: string, kindChoice: VideoKind | 'auto', signal?: AbortSignal): Promise<Video> {
  const link = parseVideoLink(raw)
  if (!link) {
    throw new Error(
      'Este link não é de um vídeo reproduzível. Use um link de vídeo do YouTube, Vimeo ou TikTok, ou um arquivo de vídeo direto (.mp4, .webm).',
    )
  }
  const autoKind: VideoKind =
    link.platform === 'tiktok' || /\/shorts\//.test(raw) ? 'short' : 'long'
  const kind = kindChoice === 'auto' ? autoKind : kindChoice
  let info: OEmbedInfo = { title: '', authorName: '', thumbnail: '' }
  if (link.platform !== 'file') {
    info = await apiGet<OEmbedInfo>('/api/oembed', { url: link.originalUrl }, signal)
  }
  const fileName = decodeURIComponent(link.originalUrl.split('/').pop() ?? 'Vídeo')
  const host = new URL(link.originalUrl).hostname
  const platformLabel = { youtube: 'YouTube', vimeo: 'Vimeo', tiktok: 'TikTok', file: host }[link.platform]
  return {
    id: `links:${link.platform}:${link.externalId}`,
    provider: 'links',
    platform: link.platform,
    externalId: link.externalId,
    title: info.title || fileName,
    channelTitle: info.authorName || platformLabel,
    thumbnail:
      info.thumbnail || (link.platform === 'youtube' ? `https://i.ytimg.com/vi/${link.externalId}/hqdefault.jpg` : ''),
    originalUrl: link.originalUrl,
    mediaUrl: link.mediaUrl,
    kind,
    embeddable: true,
    publishedAt: new Date().toISOString(),
  }
}

export const linksProvider: VideoSourceProvider = {
  id: 'links',
  name: 'Meus links',
  description: 'Vídeos individuais que você adiciona colando o link (YouTube, Vimeo, TikTok ou arquivo de vídeo direto).',
  capabilities: { shorts: true, long: true, search: true, pagination: true, metadata: true, related: false },
  playback: 'Player oficial de cada plataforma (YouTube, Vimeo, TikTok) ou player HTML5 para arquivos diretos.',
  limitations: [
    'Apenas links de vídeos individuais. Páginas comuns de sites não são tratadas como vídeo.',
    'O autor pode bloquear a incorporação; nesse caso a Nexora oferece abrir o vídeo original.',
    'Arquivos diretos precisam permitir reprodução de outros domínios.',
  ],
  async fetchShorts(ctx, pageToken) {
    return paginate(ctx.state.links.filter((v) => v.kind === 'short'), pageToken)
  },
  async fetchLong(ctx, query, pageToken) {
    const base = ctx.state.links.filter((v) => v.kind === 'long')
    return paginate(query.query ? localSearch(base, query.query, 'long') : base, pageToken)
  },
  async search(ctx, q, kind, pageToken) {
    return paginate(localSearch(ctx.state.links, q, kind), pageToken)
  },
  async getVideo(ctx, externalId) {
    return ctx.state.links.find((v) => v.externalId === externalId) ?? null
  },
}
