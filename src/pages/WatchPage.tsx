import { ArrowLeft, Loader2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { Video } from '../../shared/types'
import { SourceBadge } from '../components/SourceBadge'
import { VideoActionBar } from '../components/VideoActions'
import { VideoCard } from '../components/VideoCard'
import { EmptyState, Page } from '../components/ui'
import { isAbort } from '../lib/api'
import { formatViews, timeAgo } from '../lib/share'
import { cachedVideo, rememberVideos } from '../lib/videoCache'
import { VideoPlayer } from '../players/VideoPlayer'
import { PROVIDERS } from '../providers/registry'
import { actions, getState, isProviderVisible, useAppState } from '../store/store'

function findLocal(id: string): Video | undefined {
  const s = getState()
  return cachedVideo(id) ?? s.history[id]?.video ?? s.likes[id]?.video ?? s.saved[id]?.video ?? s.links.find((l) => l.id === id) ??
    s.lists.flatMap((l) => l.items).find((i) => i.video.id === id)?.video
}

export function WatchPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [video, setVideo] = useState<Video | null | undefined>(() => findLocal(id))
  const [related, setRelated] = useState<Video[]>([])
  const [startAt] = useState(() => getState().history[id]?.progressSec ?? 0)
  const muted = useAppState((s) => s.settings.startMuted)
  const visible = useAppState((s) => (video ? isProviderVisible(s, video.provider) : true))

  useEffect(() => {
    const local = findLocal(id)
    if (local) {
      setVideo(local)
      return
    }
    const [provider, , externalId] = id.split(':')
    const p = PROVIDERS[provider as keyof typeof PROVIDERS]
    if (!p?.getVideo || !externalId) {
      setVideo(null)
      return
    }
    const ctrl = new AbortController()
    setVideo(undefined)
    p.getVideo({ state: getState(), signal: ctrl.signal }, externalId)
      .then((v) => {
        if (v) rememberVideos([v])
        setVideo(v)
      })
      .catch((e) => !isAbort(e) && setVideo(null))
    return () => ctrl.abort()
  }, [id])

  useEffect(() => {
    if (!video) return
    const p = PROVIDERS[video.provider]
    if (!p.related) return setRelated([])
    const ctrl = new AbortController()
    p.related({ state: getState(), signal: ctrl.signal }, video)
      .then((page) => {
        rememberVideos(page.items)
        setRelated(page.items.slice(0, 12))
      })
      .catch(() => setRelated([]))
    return () => ctrl.abort()
  }, [video])

  useEffect(() => {
    if (video) actions.recordHistory(video, getState().history[video.id]?.progressSec ?? 0)
  }, [video])

  const onProgress = useCallback((sec: number) => video && actions.recordHistory(video, sec), [video])

  if (video === undefined) {
    return (
      <div className="grid h-[60vh] place-items-center text-white/60">
        <Loader2 className="animate-spin" size={32} />
      </div>
    )
  }
  if (video === null) {
    return (
      <Page>
        <EmptyState title="Vídeo não encontrado" message="Este vídeo não está disponível ou a fonte não está configurada." action={<Link to="/videos" className="text-violet-300 underline">Ver vídeos completos</Link>} />
      </Page>
    )
  }
  if (!visible) {
    return (
      <Page>
        <EmptyState title="Fonte oculta" message="Você ocultou os vídeos desta plataforma em Minhas fontes." action={<Link to="/fontes" className="text-violet-300 underline">Abrir Minhas fontes</Link>} />
      </Page>
    )
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-0 py-0 md:px-8 md:py-6">
      <button type="button" onClick={() => navigate(-1)} className="mb-3 hidden items-center gap-2 text-sm text-white/60 hover:text-white md:inline-flex">
        <ArrowLeft size={16} /> Voltar
      </button>
      <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div>
          <div className="relative aspect-video w-full overflow-hidden bg-black md:rounded-2xl">
            <VideoPlayer key={video.id} video={video} active muted={muted} variant="full" startAt={startAt} onProgress={onProgress} />
          </div>
          <div className="px-4 pt-4 md:px-0">
            <div className="flex items-center gap-2">
              <SourceBadge video={video} />
              <span className="text-xs text-white/45">{[formatViews(video.viewCount), timeAgo(video.publishedAt)].filter(Boolean).join(' · ')}</span>
            </div>
            <h1 className="mt-2 font-display text-xl font-semibold leading-snug text-white md:text-2xl">{video.title}</h1>
            <p className="mt-1 text-sm text-white/60">{video.channelTitle}</p>
            {video.attribution && <p className="mt-1 text-xs text-white/40">{video.attribution}</p>}
            <div className="mt-4">
              <VideoActionBar video={video} />
            </div>
            {video.description && (
              <p className="mt-5 whitespace-pre-line rounded-2xl bg-white/[0.03] p-4 text-sm leading-relaxed text-white/65">{video.description}</p>
            )}
            <p className="mt-3 text-xs text-white/35">Curtidas e salvos ficam na sua Nexora e não são enviados para a plataforma original.</p>
          </div>
        </div>
        <aside className="px-4 pb-6 md:px-0">
          <h2 className="mb-3 font-display text-lg font-semibold text-white">{video.provider === 'youtube' ? 'Mais deste canal' : 'Relacionados'}</h2>
          {related.length === 0 ? (
            <p className="text-sm text-white/45">Sem recomendações disponíveis para esta fonte.</p>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-1">
              {related.map((v) => (
                <VideoCard key={v.id} video={v} />
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  )
}
