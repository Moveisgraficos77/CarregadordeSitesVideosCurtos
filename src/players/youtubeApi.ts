/* Carregamento único da YouTube IFrame Player API (player oficial). */

export interface YTPlayer {
  playVideo(): void
  pauseVideo(): void
  mute(): void
  unMute(): void
  seekTo(seconds: number, allowSeekAhead: boolean): void
  getCurrentTime(): number
  getDuration(): number
  getPlayerState(): number
  destroy(): void
}

interface YTNamespace {
  Player: new (
    el: HTMLElement,
    opts: {
      videoId: string
      host?: string
      playerVars?: Record<string, string | number>
      events?: {
        onReady?: (e: { target: YTPlayer }) => void
        onStateChange?: (e: { data: number; target: YTPlayer }) => void
        onError?: (e: { data: number }) => void
      }
    },
  ) => YTPlayer
}

declare global {
  interface Window {
    YT?: YTNamespace
    onYouTubeIframeAPIReady?: () => void
  }
}

let promise: Promise<YTNamespace> | null = null

export function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  if (promise) return promise
  promise = new Promise((resolve, reject) => {
    const prev = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      prev?.()
      if (window.YT) resolve(window.YT)
    }
    const s = document.createElement('script')
    s.src = 'https://www.youtube.com/iframe_api'
    s.async = true
    s.onerror = () => {
      promise = null
      reject(new Error('Não foi possível carregar o player do YouTube.'))
    }
    document.head.appendChild(s)
  })
  return promise
}

/** Códigos de erro do player: 101/150 = incorporação não permitida. */
export function youtubeErrorMessage(code: number): string {
  if (code === 101 || code === 150 || code === 153) return 'O autor deste vídeo não permite reprodução fora do YouTube.'
  if (code === 100) return 'Vídeo removido ou privado.'
  if (code === 2) return 'Vídeo inválido.'
  return 'Não foi possível reproduzir este vídeo.'
}
