import type { Video } from '../../shared/types'

const LABEL: Record<Video['platform'], string> = { youtube: 'YouTube', vimeo: 'Vimeo', tiktok: 'TikTok', file: 'Arquivo' }
const COLOR: Record<Video['platform'], string> = {
  youtube: 'bg-red-500/90',
  vimeo: 'bg-sky-500/90',
  tiktok: 'bg-fuchsia-500/90',
  file: 'bg-violet-500/90',
}

export function platformLabel(v: Video): string {
  return v.provider === 'demo' ? 'Demonstração' : LABEL[v.platform]
}

export function SourceBadge({ video, className = '' }: { video: Video; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white ${COLOR[video.platform]} ${className}`}>
      {platformLabel(video)}
    </span>
  )
}
