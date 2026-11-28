import { Bookmark, ExternalLink, Heart, Layers, Loader2, Pause, Play, Share2, Volume2, VolumeX, Zap } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type { Video } from '../../shared/types'
import { SourceBadge } from '../components/SourceBadge'
import { useShare, useVideoFlags } from '../components/VideoActions'
import { NoticeList, SourcesLink, Toggle } from '../components/ui'
import { useFeed } from '../hooks/useFeed'
import { cachedVideo } from '../lib/videoCache'
import { useToast } from '../lib/toast'
import { VideoPlayer } from '../players/VideoPlayer'
import { PROVIDERS } from '../providers/registry'
import { actions, getState, useAppState } from '../store/store'

export function ShortsPage() {
  const feed = useFeed({ type: 'shorts' })
  const [params] = useSearchParams()
  const startId = params.get('v')
  const settings = useAppState((s) => s.settings)
  const [muted, setMuted] = useState(settings.startMuted)
  const [active, setActive] = useState(0)
  const [showSources, setShowSources] = useState(false)
  const scrollerRef = useRef<HTMLDivElement>(null)

  // Vídeo inicial (aberto a partir de um card) fica no topo do feed.
  const items = useMemo(() => {
    if (!startId) return feed.items
    const s = getState()
    const start = cachedVideo(startId) ?? s.likes[startId]?.video ?? s.saved[startId]?.video ?? s.history[startId]?.video ?? s.links.find((l) => l.id === startId)
    return start ? [start, ...feed.items.filter((v) => v.id !== start.id)] : feed.items
  }, [feed.items, startId])

  useEffect(() => {
    const root = scrollerRef.current
    if (!root || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.index))
        }
      },
      { root, threshold: 0.6 },
    )
    root.querySelectorAll('[data-index]').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [items.length])

  const { hasMore, loading, loadMore } = feed
  useEffect(() => {
    if (items.length && active >= items.length - 3 && hasMore && !loading) loadMore()
  }, [active, items.length, hasMore, loading, loadMore])

  const scrollTo = useCallback((index: number) => {
    const el = scrollerRef.current?.querySelector<HTMLElement>(`[data-index="${index}"]`)
    el?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.key === 'ArrowDown' || e.key === 'j') {
        e.preventDefault()
        scrollTo(Math.min(active + 1, items.length - 1))
      } else if (e.key === 'ArrowUp' || e.key === 'k') {
        e.preventDefault()
        scrollTo(Math.max(active - 1, 0))
      } else if (e.key === 'm') setMuted((m) => !m)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active, items.length, scrollTo])

  const empty = feed.initialized && !feed.loading && items.length === 0

  return (
    <div className="relative h-dvh bg-black">
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between bg-gradient-to-b from-black/70 to-transparent px-4 pb-8 pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="pointer-events-auto flex items-center gap-2 font-display text-lg font-bold text-white">
          <Zap size={20} className="text-violet-400" /> Shorts
        </div>
        <button
          type="button"
          onClick={() => setShowSources((v) => !v)}
          className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-sm text-white backdrop-blur hover:bg-white/20"
          aria-expanded={showSources}
        >
          <Layers size={16} /> Fontes
        </button>
      </div>
      {showSources && <ShortsSourcesPanel onClose={() => setShowSources(false)} />}

      {empty || feed.noSources ? (
        <div className="flex h-full items-center justify-center p-6">
          <div className="max-w-md text-center">
            <Zap size={36} className="mx-auto text-violet-400" />
            <h2 className="mt-3 font-display text-xl font-semibold text-white">
              {feed.noSources ? 'Nenhuma fonte ativa nos Shorts' : 'Nenhum vídeo curto encontrado'}
            </h2>
            <p className="mt-2 text-sm text-white/55">
              {feed.noSources
                ? 'Ative pelo menos uma fonte para os Shorts em Minhas fontes.'
                : 'Suas fontes não retornaram vídeos curtos agora. Adicione canais do YouTube, links de Shorts/TikTok ou verifique a configuração.'}
            </p>
            <div className="mt-4 text-left">
              <NoticeList notices={feed.notices} />
            </div>
            <div className="mt-2 flex justify-center gap-2">
              <SourcesLink />
              <button type="button" onClick={feed.reload} className="rounded-xl border border-white/10 px-4 py-2 text-sm text-white">
                Tentar novamente
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div ref={scrollerRef} className="shorts-scroller h-full overflow-y-scroll" aria-label="Feed de Shorts">
          {items.map((video, i) => (
            <ShortItem
              key={video.id}
              index={i}
              video={video}
              mounted={Math.abs(i - active) <= (settings.dataSaver ? 0 : 1)}
              active={i === active}
              autoplay={settings.autoplay}
              muted={muted}
              onToggleMute={() => setMuted((m) => !m)}
            />
          ))}
          {(feed.loading || !feed.initialized) && (
            <div className="shorts-item grid h-dvh place-items-center text-white/60">
              <Loader2 className="animate-spin" size={32} />
            </div>
          )}
          {feed.initialized && !feed.hasMore && items.length > 0 && (
            <div className="shorts-item grid h-[50dvh] place-items-center px-6 text-center text-sm text-white/50">
              <div>
                Você chegou ao fim dos Shorts das suas fontes.
                <div className="mt-3">
                  <SourcesLink />
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function ShortItem({
  video,
  index,
  mounted,
  active,
  autoplay,
  muted,
  onToggleMute,
}: {
  video: Video
  index: number
  mounted: boolean
  active: boolean
  autoplay: boolean
  muted: boolean
  onToggleMute: () => void
}) {
  const [paused, setPaused] = useState(!autoplay)
  const { liked, saved } = useVideoFlags(video)
  const toast = useToast()
  const share = useShare()

  useEffect(() => {
    if (active) {
      setPaused(!autoplay)
      actions.recordHistory(video, getState().history[video.id]?.progressSec ?? 0)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active])

  const onProgress = useCallback((sec: number) => actions.recordHistory(video, sec), [video])
  const playing = active && !paused

  return (
    <section data-index={index} className="shorts-item relative flex h-dvh w-full items-center justify-center" aria-label={video.title}>
      <div className="relative h-full w-full max-w-[min(100vw,calc(100dvh*9/16))] overflow-hidden bg-black md:my-4 md:h-[calc(100dvh-2rem)] md:rounded-2xl">
        {mounted ? (
          <VideoPlayer video={video} active={playing} muted={muted} variant="feed" onProgress={onProgress} />
        ) : (
          video.thumbnail && <img src={video.thumbnail} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
        )}
        {/* Camada de toque para pausar/retomar */}
        <button
          type="button"
          aria-label={playing ? 'Pausar' : 'Reproduzir'}
          onClick={() => setPaused((p) => !p)}
          className="absolute inset-0 z-[5] h-full w-full cursor-pointer"
        >
          {!playing && active && (
            <span className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/50 text-white backdrop-blur">
              {paused ? <Play size={30} /> : <Pause size={30} />}
            </span>
          )}
        </button>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/90 via-black/40 to-transparent px-4 pb-24 pt-20 md:pb-6">
          <div className="pointer-events-auto max-w-[78%]">
            <div className="flex items-center gap-2">
              <SourceBadge video={video} />
              <span className="truncate text-sm font-semibold text-white">{video.channelTitle}</span>
            </div>
            <h2 className="mt-2 line-clamp-2 text-[15px] font-medium leading-snug text-white">{video.title}</h2>
            {video.attribution && <p className="mt-1 text-[11px] text-white/50">{video.attribution}</p>}
            <a
              href={video.originalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-1 text-xs text-white/70 underline-offset-2 hover:underline"
            >
              <ExternalLink size={13} /> Ver original
            </a>
          </div>
        </div>

        <div className="absolute bottom-28 right-3 z-10 flex flex-col items-center gap-4 md:bottom-8">
          <ActionButton
            label={liked ? 'Descurtir' : 'Curtir'}
            active={liked}
            onClick={() => toast(actions.toggleLike(video) ? 'Curtido na Nexora' : 'Curtida removida')}
          >
            <Heart size={26} className={liked ? 'like-pop fill-violet-400 text-violet-400' : ''} />
          </ActionButton>
          <ActionButton
            label={saved ? 'Remover dos salvos' : 'Salvar'}
            active={saved}
            onClick={() => toast(actions.toggleSave(video) ? 'Salvo na biblioteca' : 'Removido dos salvos')}
          >
            <Bookmark size={24} className={saved ? 'fill-blue-400 text-blue-400' : ''} />
          </ActionButton>
          <ActionButton label="Compartilhar" onClick={() => void share(video)}>
            <Share2 size={24} />
          </ActionButton>
          <ActionButton label={muted ? 'Ativar som' : 'Desativar som'} onClick={onToggleMute}>
            {muted ? <VolumeX size={24} /> : <Volume2 size={24} />}
          </ActionButton>
        </div>
      </div>
    </section>
  )
}

function ActionButton({ label, active, onClick, children }: { label: string; active?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className="grid h-12 w-12 place-items-center rounded-full bg-black/40 text-white backdrop-blur transition hover:bg-black/60 active:scale-90"
    >
      {children}
    </button>
  )
}

function ShortsSourcesPanel({ onClose }: { onClose: () => void }) {
  const sources = useAppState((s) => s.sources)
  return (
    <div className="absolute right-4 top-16 z-30 w-72 rounded-2xl border border-white/10 bg-ink-850/95 p-4 shadow-2xl backdrop-blur">
      <div className="mb-1 flex items-center justify-between">
        <span className="text-sm font-semibold text-white">Fontes nos Shorts</span>
        <button type="button" onClick={onClose} className="text-xs text-white/50 hover:text-white">
          Fechar
        </button>
      </div>
      {[...sources]
        .sort((a, b) => a.priority - b.priority)
        .filter((s) => PROVIDERS[s.providerId].capabilities.shorts)
        .map((s) => (
          <Toggle
            key={s.providerId}
            label={PROVIDERS[s.providerId].name}
            description={!s.enabled ? 'Fonte desativada' : s.hidden ? 'Oculta' : undefined}
            checked={s.enabled && !s.hidden && s.inShorts}
            onChange={(v) => actions.updateSource(s.providerId, v ? { inShorts: true, enabled: true, hidden: false } : { inShorts: false })}
          />
        ))}
      <Link to="/fontes" className="mt-2 block text-center text-xs text-violet-300 hover:underline">
        Mais opções em Minhas fontes
      </Link>
    </div>
  )
}
