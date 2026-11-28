import type { Video } from '../../shared/types'

const cache = new Map<string, Video>()

export function rememberVideos(videos: Video[]): void {
  for (const v of videos) cache.set(v.id, v)
  if (cache.size > 1500) {
    const extra = cache.size - 1500
    let i = 0
    for (const key of cache.keys()) {
      if (i++ >= extra) break
      cache.delete(key)
    }
  }
}

export function cachedVideo(id: string): Video | undefined {
  return cache.get(id)
}
