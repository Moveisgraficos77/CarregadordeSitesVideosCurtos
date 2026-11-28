/** Identificador de um provedor de vídeos (ex.: "youtube"). */
export type ProviderId = 'youtube' | 'links' | 'demo'

/** Formato do vídeo: curto (Shorts, até 3 min) ou completo. */
export type VideoKind = 'short' | 'long'

/** Plataformas cujo player oficial a Nexora sabe incorporar. */
export type EmbedPlatform = 'youtube' | 'vimeo' | 'tiktok' | 'file'

/** Vídeo normalizado, independente da plataforma de origem. */
export interface Video {
  /** Identificador único na Nexora: `${provider}:${platform}:${externalId}`. */
  id: string
  provider: ProviderId
  platform: EmbedPlatform
  externalId: string
  title: string
  channelTitle: string
  channelId?: string
  thumbnail: string
  durationSec?: number
  publishedAt?: string
  viewCount?: number
  description?: string
  /** Página original do vídeo na plataforma de origem. */
  originalUrl: string
  /** URL de mídia direta (somente para platform === 'file'). */
  mediaUrl?: string
  kind: VideoKind
  embeddable: boolean
  /** Texto de licença/atribuição, quando houver. */
  attribution?: string
}

export interface VideoPage {
  items: Video[]
  nextPageToken?: string
}

export interface ChannelInfo {
  id: string
  title: string
  thumbnail: string
  uploadsPlaylistId: string
  handle?: string
}

export interface VideoCategory {
  id: string
  title: string
}

export interface OEmbedInfo {
  title: string
  authorName: string
  thumbnail: string
}

export interface ApiErrorBody {
  error: {
    code: string
    message: string
  }
}
