import type { AppState, HistoryEntry, LibraryEntry, Playlist } from './types'

function mergeEntries<T extends LibraryEntry>(a: Record<string, T>, b: Record<string, T>): Record<string, T> {
  const out: Record<string, T> = { ...a }
  for (const [id, e] of Object.entries(b)) if (!out[id] || out[id].at < e.at) out[id] = e
  return out
}

function mergeLists(a: Playlist[], b: Playlist[]): Playlist[] {
  const byId = new Map(a.map((l) => [l.id, l]))
  for (const l of b) {
    const cur = byId.get(l.id)
    if (!cur) byId.set(l.id, l)
    else {
      const items = new Map(cur.items.map((i) => [i.video.id, i]))
      for (const i of l.items) if (!items.has(i.video.id)) items.set(i.video.id, i)
      byId.set(l.id, { ...cur, items: [...items.values()] })
    }
  }
  return [...byId.values()]
}

/**
 * Une os dados locais (anônimos) com os da conta. Curtidas, salvos, histórico e
 * listas são unidos; preferências usam a versão mais recente.
 */
export function mergeStates(local: AppState, remote: Partial<AppState>, remoteUpdatedAt: number): AppState {
  const remoteNewer = remoteUpdatedAt > local.updatedAt
  return {
    ...local,
    likes: mergeEntries(local.likes, remote.likes ?? {}),
    saved: mergeEntries(local.saved, remote.saved ?? {}),
    history: mergeEntries<HistoryEntry>(local.history, remote.history ?? {}),
    lists: mergeLists(local.lists, remote.lists ?? []),
    sources: remoteNewer && remote.sources ? remote.sources : local.sources,
    youtube: remoteNewer && remote.youtube ? remote.youtube : local.youtube,
    links: [...new Map([...(remote.links ?? []), ...local.links].map((v) => [v.id, v])).values()],
    settings: remoteNewer && remote.settings ? { ...local.settings, ...remote.settings } : local.settings,
  }
}
