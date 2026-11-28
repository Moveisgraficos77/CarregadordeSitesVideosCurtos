import { ApiError } from './api'

export interface Notice {
  providerId?: string
  title: string
  message: string
  kind: 'config' | 'error'
}

export function describeError(err: unknown, providerName?: string): Notice {
  const prefix = providerName ? `${providerName}: ` : ''
  if (err instanceof ApiError) {
    if (err.code === 'YOUTUBE_NOT_CONFIGURED' || err.code === 'API_UNAVAILABLE') {
      return {
        title: `${prefix}integração não configurada`,
        message:
          err.code === 'API_UNAVAILABLE'
            ? 'O servidor da Nexora não respondeu. Rode com "npm run dev" ou publique na Vercel.'
            : 'Defina a variável YOUTUBE_API_KEY no servidor (veja o README) para carregar vídeos do YouTube.',
        kind: 'config',
      }
    }
    return { title: `${prefix}não foi possível carregar`, message: err.message, kind: 'error' }
  }
  if (err instanceof Error) return { title: `${prefix}erro`, message: err.message, kind: 'error' }
  return { title: `${prefix}erro`, message: 'Erro desconhecido.', kind: 'error' }
}
