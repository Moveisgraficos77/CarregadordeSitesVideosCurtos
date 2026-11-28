import type { ProviderId } from '../../shared/types'
import type { AppState, SourceSettings } from '../store/types'
import { demoProvider } from './demo'
import { linksProvider } from './links'
import type { VideoSourceProvider } from './types'
import { youtubeProvider } from './youtube'

export const PROVIDERS: Record<ProviderId, VideoSourceProvider> = {
  youtube: youtubeProvider,
  links: linksProvider,
  demo: demoProvider,
}

export type FeedScope = 'inShorts' | 'inLong' | 'inSearch'

/** Fontes ativas para um contexto, ordenadas por prioridade. */
export function activeSources(state: AppState, scope: FeedScope): SourceSettings[] {
  return state.sources
    .filter((s) => s.enabled && !s.hidden && s[scope])
    .sort((a, b) => a.priority - b.priority)
}

/** Plataformas de interesse ainda sem integração oficial disponível. Exibidas apenas como informação. */
export const UNAVAILABLE_PLATFORMS = [
  {
    name: 'TikTok',
    reason:
      'A API oficial do TikTok não oferece um feed público de vídeos de terceiros. Vídeos individuais podem ser adicionados em "Meus links" usando o player oficial.',
  },
  {
    name: 'Vimeo',
    reason:
      'A busca exige um token da API do Vimeo (ainda não integrado). Vídeos individuais funcionam em "Meus links" com o player oficial.',
  },
  {
    name: 'Instagram / Facebook',
    reason: 'Não há API pública para listar Reels de terceiros. Não há integração disponível.',
  },
]
