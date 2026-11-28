import { Bookmark, Check, ExternalLink, Heart, ListPlus, Plus, Share2 } from 'lucide-react'
import { useState } from 'react'
import type { Video } from '../../shared/types'
import { shareVideo } from '../lib/share'
import { useToast } from '../lib/toast'
import { actions, useAppState } from '../store/store'

export function useVideoFlags(video: Video) {
  const liked = useAppState((s) => Boolean(s.likes[video.id]))
  const saved = useAppState((s) => Boolean(s.saved[video.id]))
  return { liked, saved }
}

export function useShare() {
  const toast = useToast()
  return async (video: Video) => {
    const r = await shareVideo(video)
    if (r === 'copied') toast('Link copiado')
    else if (r === 'failed') toast('Não foi possível compartilhar')
  }
}

/** Botões de ação para a página de vídeo completo. */
export function VideoActionBar({ video }: { video: Video }) {
  const { liked, saved } = useVideoFlags(video)
  const toast = useToast()
  const share = useShare()
  const [listOpen, setListOpen] = useState(false)
  const base = 'inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] px-4 py-2 text-sm font-medium text-white hover:bg-white/[0.1]'
  return (
    <div className="relative flex flex-wrap gap-2">
      <button
        type="button"
        className={`${base} ${liked ? 'border-violet-500/50 bg-violet-500/15' : ''}`}
        aria-pressed={liked}
        onClick={() => toast(actions.toggleLike(video) ? 'Curtido na Nexora' : 'Curtida removida')}
      >
        <Heart size={17} className={liked ? 'like-pop fill-violet-400 text-violet-400' : ''} /> {liked ? 'Curtido' : 'Curtir'}
      </button>
      <button
        type="button"
        className={`${base} ${saved ? 'border-blue-500/50 bg-blue-500/15' : ''}`}
        aria-pressed={saved}
        onClick={() => toast(actions.toggleSave(video) ? 'Salvo na biblioteca' : 'Removido dos salvos')}
      >
        <Bookmark size={17} className={saved ? 'fill-blue-400 text-blue-400' : ''} /> {saved ? 'Salvo' : 'Salvar'}
      </button>
      <button type="button" className={base} onClick={() => setListOpen((o) => !o)} aria-expanded={listOpen}>
        <ListPlus size={17} /> Lista
      </button>
      <button type="button" className={base} onClick={() => void share(video)}>
        <Share2 size={17} /> Compartilhar
      </button>
      <a className={base} href={video.originalUrl} target="_blank" rel="noopener noreferrer">
        <ExternalLink size={17} /> Original
      </a>
      {listOpen && <ListMenu video={video} onClose={() => setListOpen(false)} />}
    </div>
  )
}

export function ListMenu({ video, onClose }: { video: Video; onClose: () => void }) {
  const lists = useAppState((s) => s.lists)
  const [name, setName] = useState('')
  return (
    <div className="absolute left-0 top-full z-30 mt-2 w-72 rounded-2xl border border-white/10 bg-ink-850 p-3 shadow-2xl">
      <div className="mb-2 flex items-center justify-between px-1">
        <span className="text-sm font-semibold text-white">Adicionar à lista</span>
        <button type="button" onClick={onClose} className="text-xs text-white/50 hover:text-white">
          Fechar
        </button>
      </div>
      <div className="max-h-52 overflow-y-auto">
        {lists.length === 0 && <p className="px-1 py-2 text-xs text-white/45">Você ainda não tem listas.</p>}
        {lists.map((l) => {
          const has = l.items.some((i) => i.video.id === video.id)
          return (
            <button
              key={l.id}
              type="button"
              onClick={() => actions.toggleInList(l.id, video)}
              className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm text-white/80 hover:bg-white/5"
            >
              <span className="truncate">{l.name}</span>
              {has && <Check size={16} className="text-violet-400" />}
            </button>
          )
        })}
      </div>
      <form
        className="mt-2 flex gap-2 border-t border-white/5 pt-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          const id = actions.createList(name)
          actions.toggleInList(id, video)
          setName('')
        }}
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={80}
          placeholder="Nova lista"
          aria-label="Nome da nova lista"
          className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/30 px-3 py-1.5 text-sm text-white placeholder:text-white/30"
        />
        <button type="submit" aria-label="Criar lista" className="rounded-lg brand-gradient px-2.5 text-white">
          <Plus size={16} />
        </button>
      </form>
    </div>
  )
}
