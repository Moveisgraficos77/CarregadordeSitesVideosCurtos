import { useEffect, useState } from 'react'
import { API_BASE } from '../lib/api'

export type Health = { youtube: boolean } | 'offline' | null

let cached: Promise<Health> | null = null

async function checkHealth(): Promise<Health> {
  try {
    const r = await fetch(`${API_BASE}/api/health`)
    if (!r.ok) return 'offline'
    return (await r.json()) as { youtube: boolean }
  } catch {
    return 'offline'
  }
}

/** Consulta /api/health uma vez por sessão para saber se as chaves do servidor existem. */
export function useServerHealth(): Health {
  const [health, setHealth] = useState<Health>(null)
  useEffect(() => {
    cached ??= checkHealth()
    let alive = true
    void cached.then((h) => alive && setHealth(h))
    return () => {
      alive = false
    }
  }, [])
  return health
}
