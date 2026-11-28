import { ArrowDown, ArrowUp, CheckCircle2, CircleAlert, EyeOff, Link2, Loader2, Plus, Trash2, Tv, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import type { ProviderId, VideoKind } from '../../shared/types'
import { Button, Card, Page, PageHeader, Toggle } from '../components/ui'
import { useServerHealth } from '../hooks/useServerHealth'
import { describeError } from '../lib/errors'
import { useToast } from '../lib/toast'
import { videoFromLink } from '../providers/links'
import { PROVIDERS, UNAVAILABLE_PLATFORMS } from '../providers/registry'
import { resolveChannel } from '../providers/youtube'
import { actions, useAppState } from '../store/store'
import type { SourceSettings } from '../store/types'

function StatusPill({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
        ok ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-200'
      }`}
    >
      {ok ? <CheckCircle2 size={12} /> : <CircleAlert size={12} />} {label}
    </span>
  )
}

export function SourcesPage() {
  const sources = useAppState((s) => [...s.sources].sort((a, b) => a.priority - b.priority))
  const health = useServerHealth()
  const added = sources.filter((s) => s.enabled)
  const available = sources.filter((s) => !s.enabled)

  const status = (id: ProviderId): { ok: boolean; label: string } => {
    if (PROVIDERS[id].requiresServerConfig !== 'youtube') return { ok: true, label: 'Funcionando' }
    if (health === null) return { ok: true, label: 'Verificando…' }
    if (health === 'offline') return { ok: false, label: 'Servidor indisponível' }
    return health.youtube ? { ok: true, label: 'Conectado' } : { ok: false, label: 'Chave da API ausente' }
  }

  return (
    <Page>
      <PageHeader
        title="Minhas fontes"
        subtitle="Escolha de onde vêm seus vídeos, onde eles aparecem e em que ordem. Tudo fica salvo neste aparelho, sem login."
      />
      <div className="flex flex-col gap-5">
        {added.map((src, i) => (
          <SourceCard key={src.providerId} src={src} first={i === 0} last={i === added.length - 1} status={status(src.providerId)}>
            {src.providerId === 'youtube' && <YoutubeConfig />}
            {src.providerId === 'links' && <LinksConfig />}
          </SourceCard>
        ))}

        {available.length > 0 && (
          <Card>
            <h2 className="mb-3 font-display text-lg font-semibold text-white">Fontes disponíveis</h2>
            <div className="flex flex-col divide-y divide-white/5">
              {available.map((src) => (
                <div key={src.providerId} className="flex items-center justify-between gap-4 py-3">
                  <div>
                    <div className="font-medium text-white">{PROVIDERS[src.providerId].name}</div>
                    <div className="text-xs text-white/45">{PROVIDERS[src.providerId].description}</div>
                  </div>
                  <Button variant="ghost" onClick={() => actions.updateSource(src.providerId, { enabled: true, hidden: false })}>
                    <Plus size={16} /> Adicionar
                  </Button>
                </div>
              ))}
            </div>
          </Card>
        )}

        <Card>
          <h2 className="font-display text-lg font-semibold text-white">Outras plataformas</h2>
          <p className="mb-3 text-sm text-white/45">Ainda sem integração oficial disponível. A Nexora não usa scraping nem extração não autorizada de vídeos.</p>
          <ul className="flex flex-col gap-3">
            {UNAVAILABLE_PLATFORMS.map((p) => (
              <li key={p.name} className="rounded-xl bg-white/[0.03] p-3 text-sm">
                <div className="font-medium text-white/80">{p.name}</div>
                <div className="text-white/45">{p.reason}</div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </Page>
  )
}

function SourceCard({
  src,
  first,
  last,
  status,
  children,
}: {
  src: SourceSettings
  first: boolean
  last: boolean
  status: { ok: boolean; label: string }
  children?: ReactNode
}) {
  const p = PROVIDERS[src.providerId]
  const [showInfo, setShowInfo] = useState(false)
  const set = (patch: Partial<SourceSettings>) => actions.updateSource(src.providerId, patch)
  return (
    <Card className={src.hidden ? 'opacity-70' : ''}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-display text-lg font-semibold text-white">{p.name}</h2>
            <StatusPill {...status} />
            {src.hidden && (
              <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-white/70">
                <EyeOff size={12} /> Oculta
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-white/50">{p.description}</p>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Aumentar prioridade" disabled={first} onClick={() => actions.moveSource(src.providerId, -1)} className="rounded-lg p-2 text-white/60 hover:bg-white/5 disabled:opacity-30">
            <ArrowUp size={17} />
          </button>
          <button type="button" aria-label="Diminuir prioridade" disabled={last} onClick={() => actions.moveSource(src.providerId, 1)} className="rounded-lg p-2 text-white/60 hover:bg-white/5 disabled:opacity-30">
            <ArrowDown size={17} />
          </button>
          <button type="button" aria-label="Remover fonte" onClick={() => set({ enabled: false })} className="rounded-lg p-2 text-white/60 hover:bg-red-500/10 hover:text-red-300">
            <Trash2 size={17} />
          </button>
        </div>
      </div>

      <div className="mt-3 grid gap-x-8 sm:grid-cols-2">
        <Toggle label="Mostrar nos Shorts" checked={src.inShorts} onChange={(v) => set({ inShorts: v })} description={p.capabilities.shorts ? undefined : 'Esta fonte não tem vídeos curtos'} />
        <Toggle label="Mostrar em Vídeos completos" checked={src.inLong} onChange={(v) => set({ inLong: v })} />
        <Toggle label="Participar da pesquisa" checked={src.inSearch} onChange={(v) => set({ inSearch: v })} />
        <Toggle label="Ocultar todos os vídeos desta plataforma" checked={src.hidden} onChange={(v) => set({ hidden: v })} description="Some também da biblioteca e do histórico" />
      </div>

      <button type="button" onClick={() => setShowInfo((v) => !v)} className="mt-2 text-xs text-violet-300 hover:underline">
        {showInfo ? 'Ocultar detalhes' : 'Recursos e limitações'}
      </button>
      {showInfo && (
        <div className="mt-3 grid gap-4 rounded-xl bg-black/20 p-4 text-sm sm:grid-cols-2">
          <div>
            <div className="mb-1 font-semibold text-white/80">Recursos</div>
            <ul className="space-y-0.5 text-white/55">
              {Object.entries({ shorts: 'Shorts', long: 'Vídeos completos', search: 'Pesquisa', pagination: 'Paginação', metadata: 'Metadados', related: 'Relacionados' }).map(([k, label]) => (
                <li key={k}>
                  {p.capabilities[k as keyof typeof p.capabilities] ? '✓' : '—'} {label}
                </li>
              ))}
            </ul>
            <div className="mb-1 mt-3 font-semibold text-white/80">Reprodução</div>
            <p className="text-white/55">{p.playback}</p>
          </div>
          <div>
            <div className="mb-1 font-semibold text-white/80">Limitações</div>
            <ul className="list-disc space-y-1 pl-4 text-white/55">
              {p.limitations.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
      {children && <div className="mt-4 border-t border-white/5 pt-4">{children}</div>}
    </Card>
  )
}

function YoutubeConfig() {
  const channels = useAppState((s) => s.youtube.channels)
  const topics = useAppState((s) => s.youtube.topics)
  const [q, setQ] = useState('')
  const [topic, setTopic] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const toast = useToast()

  const add = async () => {
    if (q.trim().length < 2) return
    setBusy(true)
    setError(null)
    try {
      const ch = await resolveChannel(q.trim())
      actions.addChannel(ch)
      setQ('')
      toast(`Canal "${ch.title}" adicionado`)
    } catch (e) {
      setError(describeError(e).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div>
        <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
          <Tv size={16} /> Canais seguidos
        </h3>
        <p className="mb-3 text-xs text-white/45">Os vídeos desses canais entram no seu feed. Use o @nome, o link ou o ID do canal.</p>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            void add()
          }}
        >
          <input
            value={q}
            onChange={(e) => setQ(e.target.value.slice(0, 200))}
            placeholder="@canal ou youtube.com/@canal"
            aria-label="Canal do YouTube"
            className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/30"
          />
          <Button type="submit" disabled={busy}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Adicionar
          </Button>
        </form>
        {error && <p className="mt-2 text-xs text-amber-300">{error}</p>}
        <ul className="mt-3 flex flex-col gap-2">
          {channels.map((c) => (
            <li key={c.id} className="flex items-center gap-3 rounded-xl bg-white/[0.03] p-2">
              {c.thumbnail && <img src={c.thumbnail} alt="" className="h-8 w-8 rounded-full" />}
              <span className="min-w-0 flex-1 truncate text-sm text-white">{c.title}</span>
              <button type="button" aria-label={`Remover ${c.title}`} onClick={() => actions.removeChannel(c.id)} className="p-1 text-white/50 hover:text-white">
                <X size={16} />
              </button>
            </li>
          ))}
          {channels.length === 0 && <li className="text-xs text-white/40">Nenhum canal. O feed usa vídeos em alta e os temas abaixo.</li>}
        </ul>
      </div>
      <div>
        <h3 className="text-sm font-semibold text-white">Temas dos Shorts</h3>
        <p className="mb-3 text-xs text-white/45">Até 5 temas usados para buscar Shorts no YouTube (cada busca consome cota da API).</p>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (topic.trim()) actions.setTopics([...topics, topic])
            setTopic('')
          }}
        >
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value.slice(0, 60))}
            placeholder="ex.: culinária, games"
            aria-label="Tema"
            disabled={topics.length >= 5}
            className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/30"
          />
          <Button type="submit" variant="ghost" disabled={topics.length >= 5}>
            <Plus size={16} />
          </Button>
        </form>
        <div className="mt-3 flex flex-wrap gap-2">
          {topics.map((t) => (
            <span key={t} className="inline-flex items-center gap-1 rounded-full bg-violet-500/15 px-3 py-1 text-xs text-violet-100">
              {t}
              <button type="button" aria-label={`Remover tema ${t}`} onClick={() => actions.setTopics(topics.filter((x) => x !== t))}>
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      </div>
    </div>
  )
}

function LinksConfig() {
  const links = useAppState((s) => s.links)
  const [url, setUrl] = useState('')
  const [kind, setKind] = useState<VideoKind | 'auto'>('auto')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const toast = useToast()

  const add = async () => {
    setBusy(true)
    setError(null)
    try {
      const lines = url.split(/\s+/).filter(Boolean).slice(0, 20)
      let ok = 0
      const errors: string[] = []
      const failed: string[] = []
      for (const line of lines) {
        try {
          actions.addLink(await videoFromLink(line, kind))
          ok++
        } catch (e) {
          failed.push(line)
          errors.push(`${line.slice(0, 60)}: ${describeError(e).message}`)
        }
      }
      if (ok) toast(ok === 1 ? 'Vídeo adicionado' : `${ok} vídeos adicionados`)
      setUrl(failed.join('\n'))
      if (errors.length) setError(errors.join('\n'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
        <Link2 size={16} /> Adicionar links de vídeos
      </h3>
      <p className="mb-3 text-xs text-white/45">Cole um ou vários links (um por linha) de vídeos do YouTube, Vimeo, TikTok ou arquivos .mp4/.webm.</p>
      <form
        className="flex flex-col gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          void add()
        }}
      >
        <textarea
          value={url}
          onChange={(e) => setUrl(e.target.value.slice(0, 5000))}
          rows={3}
          placeholder="https://www.youtube.com/shorts/...&#10;https://vimeo.com/..."
          aria-label="Links de vídeos"
          className="rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-white placeholder:text-white/30"
        />
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as VideoKind | 'auto')}
            aria-label="Tipo de vídeo"
            className="rounded-xl border border-white/10 bg-ink-900 px-3 py-2 text-sm text-white"
          >
            <option value="auto">Detectar tipo</option>
            <option value="short">Short</option>
            <option value="long">Vídeo completo</option>
          </select>
          <Button type="submit" disabled={busy || !url.trim()}>
            {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Adicionar
          </Button>
        </div>
      </form>
      {error && <p className="mt-2 whitespace-pre-line text-xs text-amber-300">{error}</p>}
      {links.length > 0 && (
        <ul className="mt-4 flex flex-col gap-2">
          {links.map((l) => (
            <li key={l.id} className="flex items-center gap-3 rounded-xl bg-white/[0.03] p-2">
              <div className="h-10 w-16 shrink-0 overflow-hidden rounded-lg bg-ink-800">
                {l.thumbnail && <img src={l.thumbnail} alt="" className="h-full w-full object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm text-white">{l.title}</div>
                <div className="text-xs text-white/40">
                  {l.channelTitle} · {l.kind === 'short' ? 'Short' : 'Vídeo completo'}
                </div>
              </div>
              <button type="button" aria-label={`Remover ${l.title}`} onClick={() => actions.removeLink(l.id)} className="p-1 text-white/50 hover:text-white">
                <X size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
