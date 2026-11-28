import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Video, VideoPage } from '../../shared/types'
import { isAbort } from '../lib/api'
import { fetchComposite, type SubFeed } from '../lib/compositeFeed'
import { describeError, type Notice } from '../lib/errors'
import { rememberVideos } from '../lib/videoCache'
import { activeSources, PROVIDERS, type FeedScope } from '../providers/registry'
import type { LongQuery } from '../providers/types'
import { getState, useAppState } from '../store/store'

export type FeedMode = { type: 'shorts' } | { type: 'long'; query: LongQuery } | { type: 'search'; q: string; kind: 'short' | 'long' | 'any' }

interface FeedState {
  items: Video[]
  nextPageToken?: string
  loading: boolean
  initialized: boolean
  notices: Notice[]
}

const SCOPE: Record<FeedMode['type'], FeedScope> = { shorts: 'inShorts', long: 'inLong', search: 'inSearch' }

/** Feed paginado que combina todas as fontes ativas, respeitando prioridade e ocultação. */
export function useFeed(mode: FeedMode, enabled = true) {
  const scope = SCOPE[mode.type]
  // Chave que reinicia o feed quando algo relevante muda.
  const depKey = useAppState((s) =>
    JSON.stringify([
      activeSources(s, scope).map((x) => x.providerId),
      s.settings.region,
      mode.type !== 'search' ? s.youtube : null,
      mode.type === 'long' || mode.type === 'shorts' ? s.links.length : 0,
    ]),
  )
  const modeKey = JSON.stringify(mode)
  const [state, setState] = useState<FeedState>({ items: [], loading: false, initialized: false, notices: [] })
  const abortRef = useRef<AbortController | null>(null)
  const loadingRef = useRef(false)

  const feeds = useMemo((): SubFeed[] => {
    const s = getState()
    const m = JSON.parse(modeKey) as FeedMode
    return activeSources(s, scope).map((src) => {
      const p = PROVIDERS[src.providerId]
      return {
        key: p.id,
        fetch: (token: string | undefined, signal?: AbortSignal): Promise<VideoPage> => {
          const ctx = { state: getState(), signal }
          if (m.type === 'shorts') return p.fetchShorts(ctx, token)
          if (m.type === 'long') return p.fetchLong(ctx, m.query, token)
          return p.search(ctx, m.q, m.kind, token)
        },
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [depKey, modeKey, scope])

  const load = useCallback(
    async (reset: boolean) => {
      if (!enabled) return
      if (loadingRef.current && !reset) return
      abortRef.current?.abort()
      const ctrl = new AbortController()
      abortRef.current = ctrl
      loadingRef.current = true
      setState((s) => (reset ? { items: [], loading: true, initialized: false, notices: [] } : { ...s, loading: true }))
      try {
        const token = reset ? undefined : state.nextPageToken
        const result = await fetchComposite(feeds, token, ctrl.signal)
        if (ctrl.signal.aborted) return
        rememberVideos(result.items)
        const notices = result.errors.map((e) => describeError(e.error, PROVIDERS[e.key as keyof typeof PROVIDERS]?.name))
        setState((s) => {
          const seen = new Set(reset ? [] : s.items.map((v) => v.id))
          const fresh = result.items.filter((v) => !seen.has(v.id))
          return {
            items: reset ? fresh : [...s.items, ...fresh],
            nextPageToken: result.nextPageToken,
            loading: false,
            initialized: true,
            notices: reset ? notices : [...s.notices, ...notices].slice(-4),
          }
        })
      } catch (err) {
        if (isAbort(err)) return
        setState((s) => ({ ...s, loading: false, initialized: true, notices: [describeError(err)] }))
      } finally {
        if (abortRef.current === ctrl) loadingRef.current = false
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [feeds, enabled, state.nextPageToken],
  )

  const loadRef = useRef(load)
  loadRef.current = load

  useEffect(() => {
    if (enabled) void loadRef.current(true)
    return () => abortRef.current?.abort()
  }, [feeds, enabled])

  return {
    items: state.items,
    loading: state.loading,
    initialized: state.initialized,
    notices: state.notices,
    hasMore: Boolean(state.nextPageToken),
    noSources: feeds.length === 0,
    loadMore: useCallback(() => void loadRef.current(false), []),
    reload: useCallback(() => void loadRef.current(true), []),
  }
}
