import type { ApiErrorBody } from '../../shared/types'

export class ApiError extends Error {
  readonly code: string
  readonly status: number
  constructor(code: string, message: string, status = 0) {
    super(message)
    this.code = code
    this.status = status
  }
}

export function isAbort(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError'
}

/** Base das funções serverless. No app nativo (Capacitor) aponte para o domínio publicado. */
export const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? ''

/** GET em /api/* com cancelamento, uma nova tentativa em falha de rede e erros legíveis. */
export async function apiGet<T>(path: string, params: Record<string, string | undefined>, signal?: AbortSignal): Promise<T> {
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') qs.set(k, v)
  const url = `${API_BASE}${path}?${qs.toString()}`
  let lastErr: unknown
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, { signal, headers: { accept: 'application/json' } })
      const text = await res.text()
      let body: unknown = null
      try {
        body = text ? JSON.parse(text) : null
      } catch {
        body = null
      }
      if (!res.ok) {
        const e = (body as ApiErrorBody | null)?.error
        if (!e && res.status === 404) {
          throw new ApiError('API_UNAVAILABLE', 'O servidor da Nexora não está disponível neste ambiente.', 404)
        }
        throw new ApiError(e?.code ?? 'HTTP_ERROR', e?.message ?? `Erro ${res.status}`, res.status)
      }
      if (body === null) throw new ApiError('API_UNAVAILABLE', 'Resposta inválida do servidor.', res.status)
      return body as T
    } catch (err) {
      if (isAbort(err) || err instanceof ApiError) throw err
      lastErr = err
      if (attempt === 0) await new Promise((r) => setTimeout(r, 600))
    }
  }
  console.warn('[nexora] falha de rede', lastErr)
  throw new ApiError('NETWORK', 'Sem conexão com a internet ou servidor indisponível.', 0)
}
