/** Duração máxima (em segundos) para um vídeo ser tratado como Short. */
export const SHORT_MAX_SECONDS = 180

/** Converte uma duração ISO 8601 (ex.: "PT1H2M3S") em segundos. */
export function parseIsoDuration(iso: string | undefined | null): number | undefined {
  if (!iso) return undefined
  const match = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/.exec(iso)
  if (!match) return undefined
  const [, d, h, m, s] = match
  return (
    Number(d ?? 0) * 86400 + Number(h ?? 0) * 3600 + Number(m ?? 0) * 60 + Math.round(Number(s ?? 0))
  )
}

/** Formata segundos como "1:02:03" ou "4:05". */
export function formatDuration(totalSeconds: number | undefined): string {
  if (totalSeconds === undefined || !Number.isFinite(totalSeconds) || totalSeconds < 0) return ''
  const t = Math.floor(totalSeconds)
  const h = Math.floor(t / 3600)
  const m = Math.floor((t % 3600) / 60)
  const s = t % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}
