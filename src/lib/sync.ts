import type { SupabaseClient } from '@supabase/supabase-js'
import type { Video } from '../../shared/types'
import { mergeStates } from '../store/merge'
import { getState, replaceState, subscribe } from '../store/store'
import type { AppState, HistoryEntry, LibraryEntry, Playlist } from '../store/types'

/*
 * Sincronização entre o armazenamento local e o Supabase.
 * Tabelas: user_preferences, liked_videos, saved_videos, watch_history, playlists, playlist_items.
 */

type Row = { video_id: string; video: Video; created_at?: string; watched_at?: string; progress_seconds?: number }

const toMs = (iso?: string) => (iso ? Date.parse(iso) : Date.now())

async function pull(sb: SupabaseClient, userId: string): Promise<{ remote: Partial<AppState>; updatedAt: number }> {
  const [prefs, likes, saved, history, lists, items] = await Promise.all([
    sb.from('user_preferences').select('*').eq('user_id', userId).maybeSingle(),
    sb.from('liked_videos').select('video_id, video, created_at').eq('user_id', userId),
    sb.from('saved_videos').select('video_id, video, created_at').eq('user_id', userId),
    sb.from('watch_history').select('video_id, video, watched_at, progress_seconds').eq('user_id', userId),
    sb.from('playlists').select('id, name, created_at').eq('user_id', userId),
    sb.from('playlist_items').select('playlist_id, video_id, video, added_at'),
  ])
  for (const r of [prefs, likes, saved, history, lists, items]) if (r.error) throw r.error
  const toEntries = (rows: Row[] | null): Record<string, LibraryEntry> =>
    Object.fromEntries((rows ?? []).map((r) => [r.video_id, { video: r.video, at: toMs(r.created_at) }]))
  const hist: Record<string, HistoryEntry> = Object.fromEntries(
    ((history.data ?? []) as Row[]).map((r) => [r.video_id, { video: r.video, at: toMs(r.watched_at), progressSec: r.progress_seconds ?? 0 }]),
  )
  const itemRows = (items.data ?? []) as { playlist_id: string; video_id: string; video: Video; added_at: string }[]
  const playlists: Playlist[] = ((lists.data ?? []) as { id: string; name: string; created_at: string }[]).map((l) => ({
    id: l.id,
    name: l.name,
    createdAt: toMs(l.created_at),
    items: itemRows.filter((i) => i.playlist_id === l.id).map((i) => ({ video: i.video, at: toMs(i.added_at) })),
  }))
  const p = prefs.data as { sources?: AppState['sources']; settings?: AppState['settings']; youtube?: AppState['youtube']; links?: Video[]; updated_at?: string } | null
  return {
    remote: {
      likes: toEntries(likes.data as Row[]),
      saved: toEntries(saved.data as Row[]),
      history: hist,
      lists: playlists,
      sources: p?.sources,
      settings: p?.settings,
      youtube: p?.youtube,
      links: p?.links,
    },
    updatedAt: p?.updated_at ? toMs(p.updated_at) : 0,
  }
}

const iso = (ms: number) => new Date(ms).toISOString()

async function syncTable(
  sb: SupabaseClient,
  table: 'liked_videos' | 'saved_videos' | 'watch_history',
  userId: string,
  prev: Record<string, LibraryEntry> | null,
  next: Record<string, LibraryEntry>,
) {
  const upserts = Object.entries(next).filter(([id, e]) => !prev || !prev[id] || prev[id].at !== e.at)
  const deletes = prev ? Object.keys(prev).filter((id) => !next[id]) : []
  if (upserts.length) {
    const rows = upserts.map(([id, e]) =>
      table === 'watch_history'
        ? { user_id: userId, video_id: id, video: e.video, watched_at: iso(e.at), progress_seconds: (e as HistoryEntry).progressSec }
        : { user_id: userId, video_id: id, video: e.video, created_at: iso(e.at) },
    )
    const { error } = await sb.from(table).upsert(rows, { onConflict: 'user_id,video_id' })
    if (error) throw error
  }
  if (deletes.length) {
    const { error } = await sb.from(table).delete().eq('user_id', userId).in('video_id', deletes)
    if (error) throw error
  }
}

async function syncLists(sb: SupabaseClient, userId: string, prev: Playlist[] | null, next: Playlist[]) {
  const prevById = new Map((prev ?? []).map((l) => [l.id, l]))
  const changed = next.filter((l) => JSON.stringify(prevById.get(l.id)) !== JSON.stringify(l))
  const removed = prev ? prev.filter((l) => !next.some((n) => n.id === l.id)).map((l) => l.id) : []
  if (changed.length) {
    const { error } = await sb
      .from('playlists')
      .upsert(changed.map((l) => ({ id: l.id, user_id: userId, name: l.name, created_at: iso(l.createdAt) })))
    if (error) throw error
    for (const l of changed) {
      const del = await sb.from('playlist_items').delete().eq('playlist_id', l.id)
      if (del.error) throw del.error
      if (l.items.length) {
        const ins = await sb.from('playlist_items').insert(
          l.items.map((i, position) => ({ playlist_id: l.id, video_id: i.video.id, video: i.video, position, added_at: iso(i.at) })),
        )
        if (ins.error) throw ins.error
      }
    }
  }
  if (removed.length) {
    const { error } = await sb.from('playlists').delete().eq('user_id', userId).in('id', removed)
    if (error) throw error
  }
}

async function push(sb: SupabaseClient, userId: string, prev: AppState | null, next: AppState) {
  const prefsChanged =
    !prev ||
    JSON.stringify([prev.sources, prev.settings, prev.youtube, prev.links]) !==
      JSON.stringify([next.sources, next.settings, next.youtube, next.links])
  if (prefsChanged) {
    const { error } = await sb.from('user_preferences').upsert({
      user_id: userId,
      sources: next.sources,
      settings: next.settings,
      youtube: next.youtube,
      links: next.links,
      updated_at: iso(next.updatedAt),
    })
    if (error) throw error
  }
  await syncTable(sb, 'liked_videos', userId, prev?.likes ?? null, next.likes)
  await syncTable(sb, 'saved_videos', userId, prev?.saved ?? null, next.saved)
  await syncTable(sb, 'watch_history', userId, prev?.history ?? null, next.history)
  await syncLists(sb, userId, prev?.lists ?? null, next.lists)
}

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error'

/** Inicia a sincronização para um usuário autenticado. Retorna a função de parada. */
export function startSync(sb: SupabaseClient, userId: string, onStatus: (s: SyncStatus, err?: string) => void): () => void {
  let stopped = false
  let ready = false
  let lastSynced: AppState | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let running: Promise<void> = Promise.resolve()

  const flush = () => {
    running = running.then(async () => {
      if (stopped || !ready) return
      const next = getState()
      if (lastSynced === next) return
      onStatus('syncing')
      try {
        await push(sb, userId, lastSynced, next)
        lastSynced = next
        onStatus('synced')
      } catch (e) {
        onStatus('error', e instanceof Error ? e.message : String(e))
      }
    })
  }

  ;(async () => {
    onStatus('syncing')
    try {
      const { remote, updatedAt } = await pull(sb, userId)
      if (stopped) return
      replaceState(mergeStates(getState(), remote, updatedAt))
      ready = true
      flush()
    } catch (e) {
      onStatus('error', e instanceof Error ? e.message : String(e))
    }
  })()

  const unsub = subscribe(() => {
    clearTimeout(timer)
    timer = setTimeout(flush, 1500)
  })
  return () => {
    stopped = true
    clearTimeout(timer)
    unsub()
  }
}
