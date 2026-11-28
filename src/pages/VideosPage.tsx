import { Clapperboard, Search, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { VideoCategory } from '../../shared/types'
import { VideoGrid, VideoGridSkeleton } from '../components/VideoCard'
import { Chip, EmptyState, LoadMoreSentinel, NoticeList, Page, PageHeader, SourcesLink } from '../components/ui'
import { useFeed } from '../hooks/useFeed'
import { useDebounced } from '../hooks/useDebounced'
import { fetchCategories } from '../providers/youtube'
import type { LongQuery } from '../providers/types'
import { isProviderVisible, useAppState } from '../store/store'

const DURATIONS: { id: NonNullable<LongQuery['duration']>; label: string }[] = [
  { id: 'any', label: 'Qualquer duração' },
  { id: 'medium', label: '4–20 min' },
  { id: 'long', label: '+20 min' },
]
const ORDERS: { id: NonNullable<LongQuery['order']>; label: string }[] = [
  { id: 'relevance', label: 'Relevância' },
  { id: 'date', label: 'Mais recentes' },
  { id: 'viewCount', label: 'Mais vistos' },
]

export function VideosPage() {
  const [params, setParams] = useSearchParams()
  const [text, setText] = useState(params.get('q') ?? '')
  const query = useDebounced(text.trim(), 450)
  const category = params.get('cat') ?? undefined
  const duration = (params.get('dur') as LongQuery['duration']) ?? 'any'
  const order = (params.get('ord') as LongQuery['order']) ?? 'relevance'
  const region = useAppState((s) => s.settings.region)
  const youtubeOn = useAppState((s) => isProviderVisible(s, 'youtube') && s.sources.find((x) => x.providerId === 'youtube')!.inLong)
  const [categories, setCategories] = useState<VideoCategory[]>([])

  useEffect(() => {
    if (!youtubeOn) return
    const ctrl = new AbortController()
    fetchCategories(region, ctrl.signal)
      .then(setCategories)
      .catch(() => setCategories([]))
    return () => ctrl.abort()
  }, [region, youtubeOn])

  const setParam = (key: string, value: string | undefined) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }

  useEffect(() => {
    setParam('q', query || undefined)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query])

  const feed = useFeed({ type: 'long', query: { query: query || undefined, category, duration, order } })

  return (
    <Page>
      <PageHeader title="Vídeos completos" subtitle="Vídeos longos das suas fontes, no player oficial de cada plataforma." />
      <div className="mb-4 flex flex-col gap-3">
        <div className="relative">
          <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" />
          <input
            type="search"
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, 120))}
            placeholder="Pesquisar vídeos completos"
            aria-label="Pesquisar vídeos completos"
            className="w-full rounded-2xl border border-white/10 bg-ink-900 py-3 pl-11 pr-10 text-sm text-white placeholder:text-white/35 focus:border-violet-500/60 focus:outline-none"
          />
          {text && (
            <button type="button" aria-label="Limpar" onClick={() => setText('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/50">
              <X size={18} />
            </button>
          )}
        </div>
        {categories.length > 0 && (
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
            <Chip active={!category} onClick={() => setParam('cat', undefined)}>
              Todos
            </Chip>
            {categories.map((c) => (
              <Chip key={c.id} active={category === c.id} onClick={() => setParam('cat', c.id)}>
                {c.title}
              </Chip>
            ))}
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Duração"
            value={duration}
            onChange={(e) => setParam('dur', e.target.value === 'any' ? undefined : e.target.value)}
            className="rounded-xl border border-white/10 bg-ink-900 px-3 py-2 text-sm text-white"
          >
            {DURATIONS.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Ordenar por"
            value={order}
            onChange={(e) => setParam('ord', e.target.value === 'relevance' ? undefined : e.target.value)}
            className="rounded-xl border border-white/10 bg-ink-900 px-3 py-2 text-sm text-white"
          >
            {ORDERS.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <NoticeList notices={feed.notices} />

      {feed.noSources ? (
        <EmptyState
          icon={<Clapperboard size={34} />}
          title="Nenhuma fonte ativa para vídeos completos"
          message="Ative uma fonte para vídeos completos em Minhas fontes."
          action={<SourcesLink />}
        />
      ) : !feed.initialized ? (
        <VideoGridSkeleton />
      ) : feed.items.length === 0 ? (
        <EmptyState
          icon={<Clapperboard size={34} />}
          title="Nenhum vídeo encontrado"
          message={query ? `Nenhum resultado para "${query}" nas suas fontes.` : 'Suas fontes não têm vídeos completos para mostrar agora.'}
          action={<SourcesLink />}
        />
      ) : (
        <>
          <VideoGrid videos={feed.items} />
          {feed.loading && <div className="mt-8"><VideoGridSkeleton count={4} /></div>}
          <LoadMoreSentinel onVisible={feed.loadMore} disabled={!feed.hasMore || feed.loading} />
        </>
      )}
    </Page>
  )
}
