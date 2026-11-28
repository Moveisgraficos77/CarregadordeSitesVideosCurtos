import { useRef, useSyncExternalStore } from 'react'
import type { ChannelInfo, Video } from '../../shared/types'
import { createDefaultState, DEFAULT_SOURCES } from './defaults'
import type { AppSettings, AppState, LibraryEntry, SourceSettings } from './types'

export const STORAGE_KEY = 'nexora:state:v1'
const HISTORY_LIMIT = 300

type Listener = () => void
const listeners = new Set<Listener>()

/** Remove campos grandes desnecessários antes de persistir um vídeo. */
export function snapshotVideo(v: Video): Video {
  return { ...v, description: v.description?.slice(0, 300) }
}

function safeRead(): string | null {
  try {
    return globalThis.localStorage?.getItem(STORAGE_KEY) ?? null
  } catch {
    return null
  }
}

function safeWrite(value: string): void {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, value)
  } catch {
    /* armazenamento indisponível (modo privado/cota): a sessão segue em memória */
  }
}

/** Garante que um estado lido do armazenamento tenha todos os campos esperados. */
export function normalizeState(raw: unknown): AppState {
  const base = createDefaultState()
  if (!raw || typeof raw !== 'object') return base
  const r = raw as Partial<AppState>
  const sources: SourceSettings[] = DEFAULT_SOURCES.map((def) => {
    const saved = Array.isArray(r.sources) ? r.sources.find((s) => s?.providerId === def.providerId) : undefined
    return saved ? { ...def, ...saved } : { ...def }
  })
  return {
    ...base,
    likes: r.likes && typeof r.likes === 'object' ? r.likes : {},
    saved: r.saved && typeof r.saved === 'object' ? r.saved : {},
    history: r.history && typeof r.history === 'object' ? r.history : {},
    lists: Array.isArray(r.lists) ? r.lists : [],
    sources,
    youtube: {
      channels: Array.isArray(r.youtube?.channels) ? r.youtube.channels : [],
      topics: Array.isArray(r.youtube?.topics) ? r.youtube.topics : base.youtube.topics,
    },
    links: Array.isArray(r.links) ? r.links : [],
    settings: { ...base.settings, ...(r.settings ?? {}) },
    updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : Date.now(),
  }
}

function load(): AppState {
  const raw = safeRead()
  if (!raw) return createDefaultState()
  try {
    return normalizeState(JSON.parse(raw))
  } catch {
    return createDefaultState()
  }
}

let state: AppState = load()
let writeTimer: ReturnType<typeof setTimeout> | undefined

export function getState(): AppState {
  return state
}

export function setState(updater: (s: AppState) => AppState): void {
  state = { ...updater(state), updatedAt: Date.now() }
  clearTimeout(writeTimer)
  writeTimer = setTimeout(() => safeWrite(JSON.stringify(state)), 150)
  listeners.forEach((l) => l())
}

export function subscribe(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Substitui todo o estado (importação, sincronização ou reset). */
export function replaceState(next: AppState): void {
  setState(() => normalizeState(next))
}

/**
 * Lê uma fatia do estado. O resultado é memorizado por (estado, seletor), então
 * seletores que criam arrays/objetos novos não causam renderizações em loop.
 */
export function useAppState<T>(selector: (s: AppState) => T): T {
  const cache = useRef<{ s: AppState; sel: (s: AppState) => T; v: T } | null>(null)
  const get = () => {
    const c = cache.current
    if (c && c.s === state && c.sel === selector) return c.v
    const v = selector(state)
    cache.current = { s: state, sel: selector, v }
    return v
  }
  return useSyncExternalStore(subscribe, get, get)
}

// Sincroniza entre abas abertas.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === STORAGE_KEY && e.newValue) {
      try {
        state = normalizeState(JSON.parse(e.newValue))
        listeners.forEach((l) => l())
      } catch {
        /* ignora */
      }
    }
  })
}

const entry = (video: Video): LibraryEntry => ({ video: snapshotVideo(video), at: Date.now() })

export const actions = {
  toggleLike(video: Video): boolean {
    const liked = !state.likes[video.id]
    setState((s) => {
      const likes = { ...s.likes }
      if (liked) likes[video.id] = entry(video)
      else delete likes[video.id]
      return { ...s, likes }
    })
    return liked
  },
  toggleSave(video: Video): boolean {
    const saved = !state.saved[video.id]
    setState((s) => {
      const next = { ...s.saved }
      if (saved) next[video.id] = entry(video)
      else delete next[video.id]
      return { ...s, saved: next }
    })
    return saved
  },
  recordHistory(video: Video, progressSec: number): void {
    setState((s) => {
      const history = { ...s.history, [video.id]: { ...entry(video), progressSec: Math.max(0, Math.floor(progressSec)) } }
      const keys = Object.keys(history)
      if (keys.length > HISTORY_LIMIT) {
        keys
          .sort((a, b) => history[a].at - history[b].at)
          .slice(0, keys.length - HISTORY_LIMIT)
          .forEach((k) => delete history[k])
      }
      return { ...s, history }
    })
  },
  removeHistory(id: string): void {
    setState((s) => {
      const history = { ...s.history }
      delete history[id]
      return { ...s, history }
    })
  },
  clearHistory(): void {
    setState((s) => ({ ...s, history: {} }))
  },
  createList(name: string): string {
    const id = crypto.randomUUID()
    setState((s) => ({ ...s, lists: [...s.lists, { id, name: name.trim().slice(0, 80) || 'Nova lista', createdAt: Date.now(), items: [] }] }))
    return id
  },
  renameList(id: string, name: string): void {
    setState((s) => ({ ...s, lists: s.lists.map((l) => (l.id === id ? { ...l, name: name.trim().slice(0, 80) || l.name } : l)) }))
  },
  deleteList(id: string): void {
    setState((s) => ({ ...s, lists: s.lists.filter((l) => l.id !== id) }))
  },
  toggleInList(listId: string, video: Video): void {
    setState((s) => ({
      ...s,
      lists: s.lists.map((l) => {
        if (l.id !== listId) return l
        const has = l.items.some((i) => i.video.id === video.id)
        return { ...l, items: has ? l.items.filter((i) => i.video.id !== video.id) : [...l.items, entry(video)] }
      }),
    }))
  },
  updateSource(providerId: SourceSettings['providerId'], patch: Partial<SourceSettings>): void {
    setState((s) => ({ ...s, sources: s.sources.map((src) => (src.providerId === providerId ? { ...src, ...patch } : src)) }))
  },
  moveSource(providerId: SourceSettings['providerId'], direction: -1 | 1): void {
    setState((s) => {
      const ordered = [...s.sources].sort((a, b) => a.priority - b.priority)
      const i = ordered.findIndex((x) => x.providerId === providerId)
      const j = i + direction
      if (i < 0 || j < 0 || j >= ordered.length) return s
      ;[ordered[i], ordered[j]] = [ordered[j], ordered[i]]
      return { ...s, sources: ordered.map((src, idx) => ({ ...src, priority: idx })) }
    })
  },
  addChannel(channel: ChannelInfo): void {
    setState((s) =>
      s.youtube.channels.some((c) => c.id === channel.id)
        ? s
        : { ...s, youtube: { ...s.youtube, channels: [...s.youtube.channels, channel].slice(0, 30) } },
    )
  },
  removeChannel(id: string): void {
    setState((s) => ({ ...s, youtube: { ...s.youtube, channels: s.youtube.channels.filter((c) => c.id !== id) } }))
  },
  setTopics(topics: string[]): void {
    const clean = [...new Set(topics.map((t) => t.trim().slice(0, 60)).filter(Boolean))].slice(0, 5)
    setState((s) => ({ ...s, youtube: { ...s.youtube, topics: clean } }))
  },
  addLink(video: Video): void {
    setState((s) => (s.links.some((l) => l.id === video.id) ? s : { ...s, links: [video, ...s.links].slice(0, 500) }))
  },
  removeLink(id: string): void {
    setState((s) => ({ ...s, links: s.links.filter((l) => l.id !== id) }))
  },
  updateSettings(patch: Partial<AppSettings>): void {
    setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }))
  },
  resetAll(): void {
    replaceState(createDefaultState())
  },
}

export function isProviderVisible(s: AppState, providerId: string): boolean {
  const src = s.sources.find((x) => x.providerId === providerId)
  return Boolean(src && src.enabled && !src.hidden)
}
