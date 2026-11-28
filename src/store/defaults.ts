import type { AppState, SourceSettings } from './types'

export const DEFAULT_SOURCES: SourceSettings[] = [
  { providerId: 'youtube', enabled: true, inShorts: true, inLong: true, inSearch: true, priority: 0, hidden: false },
  { providerId: 'links', enabled: true, inShorts: true, inLong: true, inSearch: true, priority: 1, hidden: false },
  { providerId: 'demo', enabled: true, inShorts: false, inLong: true, inSearch: true, priority: 2, hidden: false },
]

export function createDefaultState(): AppState {
  return {
    version: 1,
    likes: {},
    saved: {},
    history: {},
    lists: [],
    sources: DEFAULT_SOURCES.map((s) => ({ ...s })),
    youtube: { channels: [], topics: ['#shorts'] },
    links: [],
    settings: { autoplay: true, startMuted: true, region: 'BR', dataSaver: false },
    updatedAt: Date.now(),
  }
}
