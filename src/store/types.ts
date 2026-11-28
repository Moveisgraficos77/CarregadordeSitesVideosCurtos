import type { ChannelInfo, ProviderId, Video } from '../../shared/types'

export interface LibraryEntry {
  video: Video
  at: number
}

export interface HistoryEntry extends LibraryEntry {
  progressSec: number
}

export interface Playlist {
  id: string
  name: string
  createdAt: number
  items: LibraryEntry[]
}

export interface SourceSettings {
  providerId: ProviderId
  /** A fonte está adicionada e ativa. */
  enabled: boolean
  inShorts: boolean
  inLong: boolean
  inSearch: boolean
  /** Menor número = maior prioridade. */
  priority: number
  /** Oculta completamente os vídeos da plataforma em toda a Nexora. */
  hidden: boolean
}

export interface YoutubeSourceConfig {
  channels: ChannelInfo[]
  /** Temas usados para montar o feed de Shorts quando não há canais. */
  topics: string[]
}

export interface AppSettings {
  autoplay: boolean
  startMuted: boolean
  region: string
  dataSaver: boolean
}

export interface AppState {
  version: 1
  likes: Record<string, LibraryEntry>
  saved: Record<string, LibraryEntry>
  history: Record<string, HistoryEntry>
  lists: Playlist[]
  sources: SourceSettings[]
  youtube: YoutubeSourceConfig
  links: Video[]
  settings: AppSettings
  updatedAt: number
}
