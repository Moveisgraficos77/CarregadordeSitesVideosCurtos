import { ExternalLink } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { Video } from '../../shared/types'
import { loadYouTubeApi, youtubeErrorMessage, type YTPlayer } from './youtubeApi'

export interface PlayerProps {
  video: Video
  /** Deve estar tocando (visível/ativo). */
  active: boolean
  muted: boolean
  /** "feed": imersivo, sem controles e em loop; "full": controles completos. */
  variant: 'feed' | 'full'
  startAt?: number
  onProgress?: (seconds: number, duration: number) => void
  onEnded?: () => void
}

/** Player adaptado ao provedor: sempre usa o mecanismo oficial/autorizado de cada plataforma. */
export function VideoPlayer(props: PlayerProps) {
  const { video } = props
  if (!video.embeddable) return <EmbedBlocked video={video} message="Esta fonte não permite reprodução incorporada." />
  switch (video.platform) {
    case 'youtube':
      return <YouTubePlayer {...props} />
    case 'vimeo':
      return <IframePlayer {...props} />
    case 'tiktok':
      return <IframePlayer {...props} />
    case 'file':
      return <FilePlayer {...props} />
  }
}

export function EmbedBlocked({ video, message }: { video: Video; message: string }) {
  return (
    <div className="absolute inset-0 z-[6] flex flex-col items-center justify-center gap-4 bg-black/85 p-6 text-center">
      {video.thumbnail && <img src={video.thumbnail} alt="" className="absolute inset-0 h-full w-full object-cover opacity-20" />}
      <p className="relative max-w-sm text-sm text-white/90">{message}</p>
      <a
        href={video.originalUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="relative inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-black"
      >
        <ExternalLink size={16} /> Assistir no site original
      </a>
    </div>
  )
}

function YouTubePlayer({ video, active, muted, variant, startAt, onProgress, onEnded }: PlayerProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const playerRef = useRef<YTPlayer | null>(null)
  const [ready, setReady] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const cb = useRef({ onProgress, onEnded, active, muted })
  cb.current = { onProgress, onEnded, active, muted }

  useEffect(() => {
    let cancelled = false
    let player: YTPlayer | null = null
    const mount = document.createElement('div')
    hostRef.current?.appendChild(mount)
    loadYouTubeApi()
      .then((YT) => {
        if (cancelled) return
        player = new YT.Player(mount, {
          videoId: video.externalId,
          host: 'https://www.youtube-nocookie.com',
          playerVars: {
            autoplay: 0,
            mute: 1,
            playsinline: 1,
            rel: 0,
            controls: variant === 'full' ? 1 : 0,
            fs: variant === 'full' ? 1 : 0,
            loop: variant === 'feed' ? 1 : 0,
            playlist: variant === 'feed' ? video.externalId : '',
            start: Math.floor(startAt ?? 0),
            origin: window.location.origin,
          },
          events: {
            onReady: (e) => {
              playerRef.current = e.target
              setReady(true)
            },
            onStateChange: (e) => {
              if (e.data === 0) cb.current.onEnded?.()
            },
            onError: (e) => setError(youtubeErrorMessage(e.data)),
          },
        })
      })
      .catch((e: Error) => setError(e.message))
    return () => {
      cancelled = true
      setReady(false)
      try {
        player?.destroy()
      } catch {
        /* ignora */
      }
      playerRef.current = null
      mount.remove()
    }
  }, [video.externalId, variant, startAt])

  useEffect(() => {
    const p = playerRef.current
    if (!ready || !p) return
    try {
      if (muted) p.mute()
      else p.unMute()
      if (active) p.playVideo()
      else p.pauseVideo()
    } catch {
      /* player ainda não pronto */
    }
  }, [ready, active, muted])

  useEffect(() => {
    if (!ready || !onProgress) return
    const t = setInterval(() => {
      const p = playerRef.current
      if (!p || !cb.current.active) return
      try {
        cb.current.onProgress?.(p.getCurrentTime(), p.getDuration())
      } catch {
        /* ignora */
      }
    }, 5000)
    return () => clearInterval(t)
  }, [ready, onProgress])

  return (
    <div className="absolute inset-0 bg-black">
      <div ref={hostRef} className="yt-host absolute inset-0 [&_iframe]:h-full [&_iframe]:w-full" />
      {!ready && !error && video.thumbnail && (
        <img src={video.thumbnail} alt="" className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-60" />
      )}
      {error && <EmbedBlocked video={video} message={error} />}
    </div>
  )
}

/** Vimeo e TikTok: players oficiais incorporados, controlados via postMessage. */
function IframePlayer({ video, active, muted, variant }: PlayerProps) {
  const ref = useRef<HTMLIFrameElement>(null)
  const src =
    video.platform === 'vimeo'
      ? `https://player.vimeo.com/video/${video.externalId}?muted=1&autoplay=0&playsinline=1&loop=${variant === 'feed' ? 1 : 0}&dnt=1`
      : `https://www.tiktok.com/player/v1/${video.externalId}?autoplay=0&muted=1&loop=${variant === 'feed' ? 1 : 0}&controls=${variant === 'full' ? 1 : 0}&rel=0`

  useEffect(() => {
    const win = ref.current?.contentWindow
    if (!win) return
    const send = (msg: object) => {
      try {
        win.postMessage(video.platform === 'tiktok' ? { ...msg, 'x-tiktok-player': true } : msg, '*')
      } catch {
        /* ignora */
      }
    }
    const timer = setTimeout(() => {
      if (video.platform === 'vimeo') {
        send({ method: 'setVolume', value: muted ? 0 : 1 })
        send({ method: active ? 'play' : 'pause' })
      } else {
        send({ type: muted ? 'mute' : 'unMute', value: null })
        send({ type: active ? 'play' : 'pause', value: null })
      }
    }, 400)
    return () => clearTimeout(timer)
  }, [active, muted, video.platform])

  return (
    <div className="absolute inset-0 bg-black">
      <iframe
        ref={ref}
        src={src}
        title={video.title}
        className="h-full w-full"
        allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
        allowFullScreen
        loading="lazy"
      />
    </div>
  )
}

function FilePlayer({ video, active, muted, variant, startAt, onProgress, onEnded }: PlayerProps) {
  const ref = useRef<HTMLVideoElement>(null)
  const lastReport = useRef(0)
  const [error, setError] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.muted = muted
    if (active) void el.play()?.catch(() => undefined)
    else el.pause()
  }, [active, muted])

  useEffect(() => {
    const el = ref.current
    if (el && startAt) el.currentTime = startAt
  }, [startAt])

  return (
    <div className="absolute inset-0 bg-black">
      <video
        ref={ref}
        src={video.mediaUrl}
        poster={video.thumbnail || undefined}
        className={`h-full w-full ${variant === 'feed' ? 'object-cover' : 'object-contain'}`}
        playsInline
        muted
        loop={variant === 'feed'}
        controls={variant === 'full'}
        preload={active ? 'auto' : 'metadata'}
        onTimeUpdate={(e) => {
          const el = e.currentTarget
          if (Math.abs(el.currentTime - lastReport.current) >= 5) {
            lastReport.current = el.currentTime
            onProgress?.(el.currentTime, el.duration)
          }
        }}
        onEnded={onEnded}
        onError={() => setError(true)}
      />
      {error && <EmbedBlocked video={video} message="Não foi possível carregar o arquivo de vídeo." />}
    </div>
  )
}
