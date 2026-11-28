import { ArrowRight, Clapperboard, Layers, Zap } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ShortCard, VideoCard } from '../components/VideoCard'
import { NoticeList, Page } from '../components/ui'
import { useFeed } from '../hooks/useFeed'
import { isProviderVisible, useAppState } from '../store/store'

function Row({ title, to, children }: { title: string; to?: string; children: ReactNode }) {
  return (
    <section className="mb-10">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-display text-lg font-semibold text-white md:text-xl">{title}</h2>
        {to && (
          <Link to={to} className="inline-flex items-center gap-1 text-sm text-violet-300 hover:text-violet-200">
            Ver tudo <ArrowRight size={15} />
          </Link>
        )}
      </div>
      <div className="no-scrollbar -mx-4 flex gap-4 overflow-x-auto px-4 pb-2 md:-mx-8 md:px-8">{children}</div>
    </section>
  )
}

export function HomePage() {
  const shorts = useFeed({ type: 'shorts' })
  const long = useFeed({ type: 'long', query: {} })
  const history = useAppState((s) =>
    Object.values(s.history)
      .filter((h) => h.video.kind === 'long' && isProviderVisible(s, h.video.provider))
      .filter((h) => !h.video.durationSec || h.progressSec < h.video.durationSec - 15)
      .sort((a, b) => b.at - a.at)
      .slice(0, 12),
  )
  const notices = [...shorts.notices, ...long.notices]

  return (
    <Page>
      <section className="relative mb-10 overflow-hidden rounded-3xl border border-white/[0.06] bg-ink-900 p-6 md:p-10">
        <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-violet-600/30 blur-3xl" />
        <div className="absolute -bottom-24 right-40 h-60 w-60 rounded-full bg-blue-600/25 blur-3xl" />
        <div className="relative max-w-xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-300">Sua central de vídeos</p>
          <h1 className="mt-3 font-display text-3xl font-bold leading-tight text-white md:text-5xl">
            Todo vídeo. <span className="brand-text">Um só lugar.</span>
          </h1>
          <p className="mt-3 text-sm text-white/60 md:text-base">
            Reúna Shorts e vídeos completos das fontes que você escolher. Curta e salve sem precisar de conta.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/shorts" className="inline-flex items-center gap-2 rounded-xl brand-gradient px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-900/40">
              <Zap size={18} /> Assistir Shorts
            </Link>
            <Link to="/videos" className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-5 py-3 text-sm font-semibold text-white">
              <Clapperboard size={18} /> Vídeos completos
            </Link>
            <Link to="/fontes" className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-5 py-3 text-sm font-semibold text-white">
              <Layers size={18} /> Minhas fontes
            </Link>
          </div>
        </div>
      </section>

      <NoticeList notices={notices} />

      {history.length > 0 && (
        <Row title="Continuar assistindo" to="/biblioteca?aba=historico">
          {history.map((h) => (
            <VideoCard key={h.video.id} video={h.video} progress={h.progressSec} layout="row" />
          ))}
        </Row>
      )}

      {shorts.items.length > 0 && (
        <Row title="Shorts para você" to="/shorts">
          {shorts.items.slice(0, 16).map((v) => (
            <ShortCard key={v.id} video={v} />
          ))}
        </Row>
      )}

      {long.items.length > 0 && (
        <Row title="Vídeos completos" to="/videos">
          {long.items.slice(0, 16).map((v) => (
            <VideoCard key={v.id} video={v} layout="row" />
          ))}
        </Row>
      )}

      {!long.initialized && !shorts.initialized && (
        <div className="flex gap-4 overflow-hidden">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="skeleton aspect-video w-72 shrink-0 rounded-xl" />
          ))}
        </div>
      )}
    </Page>
  )
}
