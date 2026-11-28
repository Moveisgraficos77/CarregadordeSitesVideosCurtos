import type { EmbedPlatform } from './types.js'

export interface ParsedLink {
  platform: EmbedPlatform
  externalId: string
  originalUrl: string
  mediaUrl?: string
}

const FILE_EXTENSIONS = /\.(mp4|webm|ogv|ogg|mov|m4v)$/i

/**
 * Reconhece links de vídeos individuais que podem ser reproduzidos por um
 * mecanismo autorizado (player oficial incorporado ou arquivo de vídeo direto).
 * Páginas comuns NÃO são tratadas como vídeo: retornam `null`.
 */
export function parseVideoLink(raw: string): ParsedLink | null {
  let url: URL
  try {
    url = new URL(raw.trim())
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  const host = url.hostname.replace(/^www\.|^m\./, '').toLowerCase()
  const path = url.pathname

  if (host === 'youtube.com' || host === 'music.youtube.com' || host === 'youtube-nocookie.com') {
    const v = url.searchParams.get('v')
    const fromPath = /^\/(?:shorts|embed|live)\/([\w-]{11})/.exec(path)?.[1]
    const id = v ?? fromPath
    if (id && /^[\w-]{11}$/.test(id)) {
      return { platform: 'youtube', externalId: id, originalUrl: `https://www.youtube.com/watch?v=${id}` }
    }
    return null
  }
  if (host === 'youtu.be') {
    const id = path.slice(1, 12)
    if (/^[\w-]{11}$/.test(id)) {
      return { platform: 'youtube', externalId: id, originalUrl: `https://www.youtube.com/watch?v=${id}` }
    }
    return null
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const id = /\/(?:video\/)?(\d{6,12})(?:\/|$)/.exec(path)?.[1]
    if (id) return { platform: 'vimeo', externalId: id, originalUrl: `https://vimeo.com/${id}` }
    return null
  }
  if (host === 'tiktok.com') {
    const id = /\/video\/(\d{10,25})/.exec(path)?.[1]
    if (id) return { platform: 'tiktok', externalId: id, originalUrl: url.toString() }
    return null
  }
  if (url.protocol === 'https:' && FILE_EXTENSIONS.test(path)) {
    return { platform: 'file', externalId: url.toString(), originalUrl: url.toString(), mediaUrl: url.toString() }
  }
  return null
}
