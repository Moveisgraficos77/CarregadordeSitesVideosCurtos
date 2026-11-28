import { Bookmark, Heart, History, ListVideo, Pencil, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { VideoCard } from '../components/VideoCard'
import { Button, Chip, EmptyState, Page, PageHeader } from '../components/ui'
import { actions, isProviderVisible, useAppState } from '../store/store'
import type { LibraryEntry } from '../store/types'

const TABS = [
  { id: 'curtidos', label: 'Curtidos', icon: Heart },
  { id: 'salvos', label: 'Salvos', icon: Bookmark },
  { id: 'historico', label: 'Histórico', icon: History },
  { id: 'listas', label: 'Listas', icon: ListVideo },
] as const

type Tab = (typeof TABS)[number]['id']

function EntryGrid({ entries, onRemove, showProgress }: { entries: LibraryEntry[]; onRemove?: (id: string) => void; showProgress?: boolean }) {
  return (
    <div className="grid grid-cols-1 gap-x-4 gap-y-7 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {entries.map((e) => (
        <div key={e.video.id} className="relative">
          <VideoCard video={e.video} progress={showProgress ? (e as LibraryEntry & { progressSec?: number }).progressSec : undefined} />
          {onRemove && (
            <button
              type="button"
              aria-label="Remover"
              onClick={() => onRemove(e.video.id)}
              className="absolute right-2 top-2 rounded-full bg-black/70 p-1.5 text-white/80 hover:text-white"
            >
              <X size={14} />
            </button>
          )}
        </div>
      ))}
    </div>
  )
}

export function LibraryPage() {
  const [params, setParams] = useSearchParams()
  const tab = (TABS.find((t) => t.id === params.get('aba'))?.id ?? 'curtidos') as Tab
  const visible = useAppState((s) => (e: LibraryEntry) => isProviderVisible(s, e.video.provider))
  const likes = useAppState((s) => s.likes)
  const saved = useAppState((s) => s.saved)
  const history = useAppState((s) => s.history)
  const sorted = (r: Record<string, LibraryEntry>) => Object.values(r).filter(visible).sort((a, b) => b.at - a.at)

  return (
    <Page>
      <PageHeader title="Biblioteca" subtitle="Tudo fica salvo neste aparelho. Entre na conta para sincronizar entre dispositivos." />
      <div className="no-scrollbar -mx-4 mb-6 flex gap-2 overflow-x-auto px-4">
        {TABS.map((t) => (
          <Chip key={t.id} active={tab === t.id} onClick={() => setParams({ aba: t.id }, { replace: true })}>
            <span className="inline-flex items-center gap-1.5">
              <t.icon size={15} /> {t.label}
            </span>
          </Chip>
        ))}
      </div>

      {tab === 'curtidos' &&
        (sorted(likes).length ? (
          <EntryGrid entries={sorted(likes)} onRemove={(id) => actions.toggleLike(likes[id].video)} />
        ) : (
          <EmptyState icon={<Heart size={34} />} title="Nenhum vídeo curtido" message="Toque no coração em qualquer vídeo. Não precisa de login." />
        ))}

      {tab === 'salvos' &&
        (sorted(saved).length ? (
          <EntryGrid entries={sorted(saved)} onRemove={(id) => actions.toggleSave(saved[id].video)} />
        ) : (
          <EmptyState icon={<Bookmark size={34} />} title="Nada salvo ainda" message="Use o botão Salvar para guardar vídeos e assistir depois." />
        ))}

      {tab === 'historico' &&
        (sorted(history).length ? (
          <>
            <div className="mb-4 flex justify-end">
              <Button variant="danger" onClick={() => confirm('Limpar todo o histórico?') && actions.clearHistory()}>
                <Trash2 size={16} /> Limpar histórico
              </Button>
            </div>
            <EntryGrid entries={sorted(history)} onRemove={actions.removeHistory} showProgress />
          </>
        ) : (
          <EmptyState icon={<History size={34} />} title="Histórico vazio" message="Os vídeos que você assistir aparecem aqui." />
        ))}

      {tab === 'listas' && <ListsTab />}
    </Page>
  )
}

function ListsTab() {
  const lists = useAppState((s) => s.lists)
  const [openId, setOpenId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const open = lists.find((l) => l.id === openId)

  if (open) {
    return (
      <div>
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => setOpenId(null)} className="text-sm text-white/60 hover:text-white">
            ← Listas
          </button>
          <h2 className="font-display text-xl font-semibold text-white">{open.name}</h2>
          <button
            type="button"
            aria-label="Renomear lista"
            onClick={() => {
              const n = prompt('Novo nome da lista', open.name)
              if (n) actions.renameList(open.id, n)
            }}
            className="rounded-full p-1.5 text-white/50 hover:bg-white/5 hover:text-white"
          >
            <Pencil size={16} />
          </button>
          <Button
            variant="danger"
            className="ml-auto"
            onClick={() => {
              if (confirm(`Excluir a lista "${open.name}"?`)) {
                actions.deleteList(open.id)
                setOpenId(null)
              }
            }}
          >
            <Trash2 size={16} /> Excluir
          </Button>
        </div>
        {open.items.length ? (
          <EntryGrid entries={open.items} onRemove={(id) => actions.toggleInList(open.id, open.items.find((i) => i.video.id === id)!.video)} />
        ) : (
          <EmptyState title="Lista vazia" message="Adicione vídeos pelo botão Lista na página do vídeo." />
        )}
      </div>
    )
  }

  return (
    <div>
      <form
        className="mb-6 flex max-w-md gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim()) {
            actions.createList(name)
            setName('')
          }
        }}
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={80}
          placeholder="Nome da nova lista"
          aria-label="Nome da nova lista"
          className="min-w-0 flex-1 rounded-xl border border-white/10 bg-ink-900 px-3 py-2.5 text-sm text-white placeholder:text-white/35"
        />
        <Button type="submit">Criar lista</Button>
      </form>
      {lists.length === 0 ? (
        <EmptyState icon={<ListVideo size={34} />} title="Nenhuma lista" message="Crie listas personalizadas para organizar seus vídeos." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {lists.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setOpenId(l.id)}
              className="group overflow-hidden rounded-2xl border border-white/[0.06] bg-ink-900 text-left hover:border-violet-500/40"
            >
              <div className="relative aspect-video bg-ink-800">
                {l.items[0]?.video.thumbnail && <img src={l.items[0].video.thumbnail} alt="" className="h-full w-full object-cover opacity-80" />}
                <span className="absolute bottom-2 right-2 rounded-md bg-black/75 px-2 py-0.5 text-xs text-white">{l.items.length} vídeos</span>
              </div>
              <div className="p-3 font-semibold text-white">{l.name}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
