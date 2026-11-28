import type { ApiErrorBody } from '../shared/types.js'

export class HttpError extends Error {
  readonly status: number
  readonly code: string
  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

export function json(body: unknown, init: { status?: number; cacheSeconds?: number } = {}): Response {
  const headers = new Headers({ 'content-type': 'application/json; charset=utf-8' })
  if (init.cacheSeconds && init.cacheSeconds > 0) {
    headers.set(
      'cache-control',
      `public, max-age=60, s-maxage=${init.cacheSeconds}, stale-while-revalidate=${init.cacheSeconds * 6}`,
    )
  } else {
    headers.set('cache-control', 'no-store')
  }
  return new Response(JSON.stringify(body), { status: init.status ?? 200, headers })
}

export function errorResponse(err: unknown): Response {
  if (err instanceof HttpError) {
    const body: ApiErrorBody = { error: { code: err.code, message: err.message } }
    return json(body, { status: err.status })
  }
  console.error('[nexora-api] erro inesperado', err)
  const body: ApiErrorBody = { error: { code: 'INTERNAL', message: 'Erro interno ao consultar a fonte.' } }
  return json(body, { status: 500 })
}

/** Limitador simples de requisições por IP (janela deslizante, em memória por instância). */
export class RateLimiter {
  private hits = new Map<string, number[]>()
  private readonly limit: number
  private readonly windowMs: number
  constructor(limit: number, windowMs: number) {
    this.limit = limit
    this.windowMs = windowMs
  }
  check(key: string, now = Date.now()): boolean {
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs)
    if (recent.length >= this.limit) {
      this.hits.set(key, recent)
      return false
    }
    recent.push(now)
    this.hits.set(key, recent)
    if (this.hits.size > 5000) {
      for (const [k, v] of this.hits) if (v.every((t) => now - t >= this.windowMs)) this.hits.delete(k)
    }
    return true
  }
}

/** Cache em memória com expiração (complementa o cache de CDN da Vercel). */
export class TtlCache<T> {
  private store = new Map<string, { value: T; expires: number }>()
  private readonly max: number
  constructor(max = 500) {
    this.max = max
  }
  get(key: string): T | undefined {
    const hit = this.store.get(key)
    if (!hit) return undefined
    if (hit.expires < Date.now()) {
      this.store.delete(key)
      return undefined
    }
    return hit.value
  }
  set(key: string, value: T, ttlMs: number): void {
    if (this.store.size >= this.max) {
      const oldest = this.store.keys().next().value
      if (oldest !== undefined) this.store.delete(oldest)
    }
    this.store.set(key, { value, expires: Date.now() + ttlMs })
  }
}

export function clientIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for')
  return fwd?.split(',')[0]?.trim() || request.headers.get('x-real-ip') || 'local'
}
