import type { ProviderId, Video, VideoKind, VideoPage } from '../../shared/types'
import type { AppState } from '../store/types'

export type IntegrationStatus = 'ready' | 'needs-config' | 'error'

export interface ProviderCapabilities {
  shorts: boolean
  long: boolean
  search: boolean
  pagination: boolean
  metadata: boolean
  related: boolean
}

export interface ProviderContext {
  state: AppState
  signal?: AbortSignal
}

export interface LongQuery {
  query?: string
  category?: string
  duration?: 'any' | 'medium' | 'long'
  order?: 'relevance' | 'date' | 'viewCount'
}

/**
 * Contrato de uma fonte de vídeos. Cada provedor descreve o que oferece e
 * como reproduz o conteúdo de forma autorizada.
 */
export interface VideoSourceProvider {
  id: ProviderId
  name: string
  description: string
  capabilities: ProviderCapabilities
  /** Mecanismo autorizado de reprodução. */
  playback: string
  limitations: string[]
  /** Se a fonte depende de configuração no servidor. */
  requiresServerConfig?: 'youtube'
  fetchShorts(ctx: ProviderContext, pageToken?: string): Promise<VideoPage>
  fetchLong(ctx: ProviderContext, query: LongQuery, pageToken?: string): Promise<VideoPage>
  search(ctx: ProviderContext, q: string, kind: VideoKind | 'any', pageToken?: string): Promise<VideoPage>
  related?(ctx: ProviderContext, video: Video): Promise<VideoPage>
  getVideo?(ctx: ProviderContext, externalId: string): Promise<Video | null>
}
