import { Play } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatDuration } from '../../shared/duration'
import type { Video } from '../../shared/types'
import { rememberVideos } from '../lib/videoCache'
import { encodeVideoId, formatViews, timeAgo } from '../lib/share'
import { SourceBadge } from './SourceBadge'

export function videoHref(v: Video): string {
  return v.kind === 'short' ? `/shorts?v=${encodeVideoId(v.id)}` : `/assistir/${encodeVideoId(v.id)}`
}

export function VideoCard({ video, progress, layout = 'grid' }: { video: Video; progress?: number; layout?: 'grid' | 'row' }) {
  const pct = progress && video.durationSec ? Math.min(100, (progress / video.durationSec) * 100) : 0
  return (
    <Link
      to={videoHref(video)}
      onClick={() => rememberVideos([video])}
      className={`group block ${layout === 'row' ? 'w-64 shrink-0 md:w-72' : ''}`}
    >
      <div className="relative aspect-video overflow-hidden rounded-xl bg-ink-800">
        {video.thumbnail ? (
          <img
            src={video.thumbnail}
            alt=""
            loading="lazy"
            decoding="async"
            onError={(e) => (e.currentTarget.style.visibility = 'hidden')}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]"
          />
        ) : (
          <div className="grid h-full w-full place-items-center brand-gradient opacity-60">
            <Play size={32} />
          </div>
        )}
        <SourceBadge video={video} className="absolute left-2 top-2" />
        {video.durationSec ? (
          <span className="absolute bottom-2 right-2 rounded-md bg-black/80 px-1.5 py-0.5 text-[11px] font-semibold text-white">
            {formatDuration(video.durationSec)}
          </span>
        ) : null}
        {pct > 0 && (
          <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
            <div className="h-full brand-gradient" style={{ width: `${pct}%` }} />
          </div>
        )}
      </div>
      <div className="pt-2.5">
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-white group-hover:text-violet-200">{video.title}</h3>
        <p className="mt-1 truncate text-xs text-white/50">{video.channelTitle}</p>
        <p className="truncate text-xs text-white/35">{[formatViews(video.viewCount), timeAgo(video.publishedAt)].filter(Boolean).join(' · ')}</p>
      </div>
    </Link>
  )
}

export function ShortCard({ video }: { video: Video }) {
  return (
    <Link to={videoHref(video)} onClick={() => rememberVideos([video])} className="group block w-36 shrink-0 md:w-44">
      <div className="relative aspect-[9/16] overflow-hidden rounded-xl bg-ink-800">
        {video.thumbnail && (
          <img src={video.thumbnail} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.visibility = 'hidden')} className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.04]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent" />
        <SourceBadge video={video} className="absolute left-2 top-2" />
        <p className="absolute inset-x-2 bottom-2 line-clamp-2 text-xs font-semibold text-white">{video.title}</p>
      </div>
    </Link>
  )
}

export function VideoGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-7 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        <div key={i}>
          <div className="skeleton aspect-video rounded-xl" />
          <div className="skeleton mt-3 h-3.5 w-4/5 rounded" />
          <div className="skeleton mt-2 h-3 w-1/2 rounded" />
        </div>
      ))}
    </div>
  )
}

export function VideoGrid({ videos }: { videos: Video[] }) {
  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-7 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {videos.map((v) => (
        <VideoCard key={v.id} video={v} />
      ))}
    </div>
  )
}
