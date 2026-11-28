import type { Video, VideoPage } from '../../shared/types'

/** Um sub-feed paginável (ex.: uploads de um canal ou uma busca). */
export interface SubFeed {
  key: string
  fetch: (pageToken: string | undefined, signal?: AbortSignal) => Promise<VideoPage>
}

export interface CompositeResult {
  items: Video[]
  nextPageToken?: string
  errors: { key: string; error: unknown }[]
}

type TokenMap = Record<string, string | null>

function decode(token: string | undefined): TokenMap | undefined {
  if (!token) return undefined
  try {
    return JSON.parse(token) as TokenMap
  } catch {
    return undefined
  }
}

/** Intercala itens de várias listas (round-robin) mantendo a ordem de prioridade. */
export function interleave(lists: Video[][]): Video[] {
  const out: Video[] = []
  const seen = new Set<string>()
  const max = Math.max(0, ...lists.map((l) => l.length))
  for (let i = 0; i < max; i++) {
    for (const l of lists) {
      const v = l[i]
      if (v && !seen.has(v.id)) {
        seen.add(v.id)
        out.push(v)
      }
    }
  }
  return out
}

/**
 * Busca uma página de cada sub-feed ainda não esgotado e combina os resultados.
 * O token da próxima página guarda o token individual de cada sub-feed
 * (`null` = esgotado). Falhas de um sub-feed não derrubam os demais.
 */
export async function fetchComposite(feeds: SubFeed[], pageToken: string | undefined, signal?: AbortSignal): Promise<CompositeResult> {
  const prev = decode(pageToken)
  const active = feeds.filter((f) => !prev || (f.key in prev && prev[f.key] !== null))
  const results = await Promise.allSettled(active.map((f) => f.fetch(prev?.[f.key] ?? undefined, signal)))
  const next: TokenMap = {}
  const lists: Video[][] = []
  const errors: CompositeResult['errors'] = []
  results.forEach((r, i) => {
    const key = active[i].key
    if (r.status === 'fulfilled') {
      lists.push(r.value.items)
      next[key] = r.value.nextPageToken ?? null
    } else {
      if (signal?.aborted) throw r.reason
      errors.push({ key, error: r.reason })
      next[key] = null
    }
  })
  const hasMore = Object.values(next).some((t) => t !== null)
  return { items: interleave(lists), nextPageToken: hasMore ? JSON.stringify(next) : undefined, errors }
}
