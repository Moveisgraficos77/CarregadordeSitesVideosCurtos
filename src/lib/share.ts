import type { Video } from '../../shared/types'

/** Compartilha o link original do vídeo (Web Share API ou área de transferência). */
export async function shareVideo(video: Video): Promise<'shared' | 'copied' | 'failed'> {
  const data = { title: video.title, text: `${video.title} · ${video.channelTitle}`, url: video.originalUrl }
  try {
    if (navigator.share) {
      await navigator.share(data)
      return 'shared'
    }
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return 'failed'
  }
  try {
    await navigator.clipboard.writeText(video.originalUrl)
    return 'copied'
  } catch {
    return 'failed'
  }
}

export function formatViews(n?: number): string {
  if (n === undefined) return ''
  return `${new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(n)} visualizações`
}

export function timeAgo(iso?: string): string {
  if (!iso) return ''
  const diff = (Date.now() - Date.parse(iso)) / 1000
  if (!Number.isFinite(diff)) return ''
  const rtf = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' })
  const steps: [number, Intl.RelativeTimeFormatUnit][] = [
    [60, 'second'],
    [60, 'minute'],
    [24, 'hour'],
    [30, 'day'],
    [12, 'month'],
    [Infinity, 'year'],
  ]
  let value = diff
  for (const [size, unit] of steps) {
    if (Math.abs(value) < size) return rtf.format(-Math.round(value), unit)
    value /= size
  }
  return ''
}

export function encodeVideoId(id: string): string {
  return encodeURIComponent(id)
}
