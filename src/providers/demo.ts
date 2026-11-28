import type { Video } from '../../shared/types'
import { localSearch, paginate } from './localFilter'
import type { VideoSourceProvider } from './types'

/** Arquivos hospedados no Wikimedia Commons (licenças abertas). */
const COMMONS = 'https://commons.wikimedia.org/wiki/Special:FilePath'

function film(slug: string, file: string, title: string, durationSec: number, description: string, url: string): Video {
  return {
    id: `demo:file:${slug}`,
    provider: 'demo',
    platform: 'file',
    externalId: slug,
    title,
    channelTitle: 'Blender Foundation',
    thumbnail: `${COMMONS}/${file}?width=640`,
    mediaUrl: `${COMMONS}/${file}`,
    durationSec,
    description,
    originalUrl: url,
    kind: 'long',
    embeddable: true,
    attribution: '© Blender Foundation · CC BY 3.0',
  }
}

/** Filmes abertos (Creative Commons) para demonstrar a reprodução sem nenhuma chave configurada. */
export const DEMO_VIDEOS: Video[] = [
  film('BigBuckBunny', 'Big_Buck_Bunny_4K.webm', 'Big Buck Bunny', 635, 'Curta de animação aberto do Blender Institute.', 'https://peach.blender.org/'),
  film('Sintel', 'Sintel_movie_4K.webm', 'Sintel', 888, 'Uma jovem procura seu dragão perdido.', 'https://durian.blender.org/'),
  film(
    'TearsOfSteel',
    'Tears_of_Steel_in_4k_-_Official_Blender_Foundation_release.webm',
    'Tears of Steel',
    734,
    'Ficção científica com efeitos visuais feitos em Blender.',
    'https://mango.blender.org/',
  ),
]

export const demoProvider: VideoSourceProvider = {
  id: 'demo',
  name: 'Demonstração',
  description: 'Filmes abertos da Blender Foundation (Creative Commons, via Wikimedia Commons) para testar a Nexora sem configurar nada.',
  capabilities: { shorts: false, long: true, search: true, pagination: false, metadata: true, related: true },
  playback: 'Player HTML5 com arquivos de vídeo de licença aberta.',
  limitations: ['Catálogo fixo de três filmes, apenas para demonstração.', 'Arquivos em alta resolução servidos pelo Wikimedia Commons; podem demorar em conexões lentas.'],
  async fetchShorts() {
    return { items: [] }
  },
  async fetchLong(_ctx, query) {
    return paginate(query.query ? localSearch(DEMO_VIDEOS, query.query, 'long') : DEMO_VIDEOS)
  },
  async search(_ctx, q, kind) {
    return paginate(localSearch(DEMO_VIDEOS, q, kind))
  },
  async related(_ctx, video) {
    return { items: DEMO_VIDEOS.filter((v) => v.id !== video.id) }
  },
  async getVideo(_ctx, externalId) {
    return DEMO_VIDEOS.find((v) => v.externalId === externalId) ?? null
  },
}
