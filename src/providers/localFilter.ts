import type { Video, VideoKind, VideoPage } from '../../shared/types'

const PAGE = 20

export function normalizeText(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

/** Paginação simples para listas locais. O token é o índice inicial. */
export function paginate(items: Video[], pageToken?: string): VideoPage {
  const start = Math.max(0, Number(pageToken ?? 0) || 0)
  const slice = items.slice(start, start + PAGE)
  const next = start + PAGE < items.length ? String(start + PAGE) : undefined
  return { items: slice, nextPageToken: next }
}

export function localSearch(items: Video[], q: string, kind: VideoKind | 'any'): Video[] {
  const terms = normalizeText(q).split(/\s+/).filter(Boolean)
  return items.filter((v) => {
    if (kind !== 'any' && v.kind !== kind) return false
    const hay = normalizeText(`${v.title} ${v.channelTitle} ${v.description ?? ''}`)
    return terms.every((t) => hay.includes(t))
  })
}
