import { Compass, Search, X } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { VideoGrid, VideoGridSkeleton } from '../components/VideoCard'
import { Chip, EmptyState, LoadMoreSentinel, NoticeList, Page, PageHeader, SourcesLink } from '../components/ui'
import { useDebounced } from '../hooks/useDebounced'
import { useFeed } from '../hooks/useFeed'
import { activeSources, PROVIDERS } from '../providers/registry'
import { useAppState } from '../store/store'

const KINDS = [
  { id: 'any', label: 'Tudo' },
  { id: 'short', label: 'Shorts' },
  { id: 'long', label: 'Vídeos completos' },
] as const

const SUGGESTIONS = ['música', 'tecnologia', 'receitas', 'futebol', 'documentário', 'humor']

export function ExplorePage() {
  const [params, setParams] = useSearchParams()
  const [text, setText] = useState(params.get('q') ?? '')
  const q = useDebounced(text.trim(), 450)
  const [kind, setKind] = useState<'any' | 'short' | 'long'>('any')
  const searchSources = useAppState((s) => activeSources(s, 'inSearch').map((x) => PROVIDERS[x.providerId].name).join(', '))
  const feed = useFeed({ type: 'search', q, kind }, q.length >= 2)

  const update = (value: string) => {
    setText(value.slice(0, 120))
    const next = new URLSearchParams(params)
    if (value.trim()) next.set('q', value.trim())
    else next.delete('q')
    setParams(next, { replace: true })
  }

  return (
    <Page>
      <PageHeader title="Explorar" subtitle={searchSources ? `Pesquisando em: ${searchSources}` : 'Nenhuma fonte participa da pesquisa.'} />
      <div className="relative mb-4">
        <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" />
        <input
          type="search"
          autoFocus
          value={text}
          onChange={(e) => update(e.target.value)}
          placeholder="Pesquisar em todas as suas fontes"
          aria-label="Pesquisar"
          className="w-full rounded-2xl border border-white/10 bg-ink-900 py-3.5 pl-11 pr-10 text-base text-white placeholder:text-white/35 focus:border-violet-500/60 focus:outline-none"
        />
        {text && (
          <button type="button" aria-label="Limpar pesquisa" onClick={() => update('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-white/50">
            <X size={18} />
          </button>
        )}
      </div>
      <div className="mb-6 flex gap-2">
        {KINDS.map((k) => (
          <Chip key={k.id} active={kind === k.id} onClick={() => setKind(k.id)}>
            {k.label}
          </Chip>
        ))}
      </div>

      {q.length < 2 ? (
        <div>
          <p className="mb-3 text-sm text-white/50">Sugestões</p>
          <div className="flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <Chip key={s} onClick={() => update(s)}>
                {s}
              </Chip>
            ))}
          </div>
        </div>
      ) : (
        <>
          <NoticeList notices={feed.notices} />
          {feed.noSources ? (
            <EmptyState icon={<Compass size={34} />} title="Nenhuma fonte na pesquisa" message="Escolha quais fontes participam da pesquisa em Minhas fontes." action={<SourcesLink />} />
          ) : !feed.initialized ? (
            <VideoGridSkeleton />
          ) : feed.items.length === 0 ? (
            <EmptyState icon={<Compass size={34} />} title="Nada encontrado" message={`Nenhum vídeo para "${q}" nas suas fontes.`} />
          ) : (
            <>
              <VideoGrid videos={feed.items} />
              {feed.loading && <div className="mt-8"><VideoGridSkeleton count={4} /></div>}
              <LoadMoreSentinel onVisible={feed.loadMore} disabled={!feed.hasMore || feed.loading} />
            </>
          )}
        </>
      )}
    </Page>
  )
}
