import { describe, expect, it, vi } from 'vitest'
import { handleOEmbed } from '../server/oembed'
import { handleYoutube } from '../server/youtube'

const req = (qs: string, ip = '1.1.1.1') => new Request(`http://localhost/api/youtube?${qs}`, { headers: { 'x-forwarded-for': ip } })

function ytVideo(id: string, duration: string) {
  return {
    id,
    snippet: { title: `Vídeo ${id}`, channelTitle: 'Canal', channelId: 'UC' + 'a'.repeat(22), publishedAt: '2026-01-01T00:00:00Z', thumbnails: {} },
    contentDetails: { duration },
    statistics: { viewCount: '1000' },
    status: { embeddable: true, privacyStatus: 'public' },
  }
}

describe('API do YouTube', () => {
  it('retorna 503 quando a chave não está configurada', async () => {
    const res = await handleYoutube(req('op=trending'), { apiKey: undefined })
    expect(res.status).toBe(503)
    expect((await res.json()).error.code).toBe('YOUTUBE_NOT_CONFIGURED')
  })

  it('valida parâmetros', async () => {
    const res = await handleYoutube(req('op=videos&ids=../../etc'), { apiKey: 'k' })
    expect(res.status).toBe(400)
  })

  it('busca em alta, normaliza e esconde a chave', async () => {
    const fetchImpl = vi.fn(async (url: URL | RequestInfo) => {
      expect(String(url)).toContain('chart=mostPopular')
      return Response.json({ items: [ytVideo('aaaaaaaaaaa', 'PT10M'), ytVideo('bbbbbbbbbbb', 'PT30S')], nextPageToken: 'NEXT' })
    })
    const res = await handleYoutube(req('op=trending&region=BR', '2.2.2.2'), { apiKey: 'segredo', fetchImpl: fetchImpl as typeof fetch })
    expect(res.status).toBe(200)
    const text = await res.text()
    expect(text).not.toContain('segredo')
    const body = JSON.parse(text)
    expect(body.nextPageToken).toBe('NEXT')
    expect(body.items[0]).toMatchObject({ id: 'youtube:youtube:aaaaaaaaaaa', kind: 'long', durationSec: 600 })
    expect(body.items[1].kind).toBe('short')
    expect(res.headers.get('cache-control')).toContain('s-maxage')
  })

  it('busca de shorts filtra vídeos longos', async () => {
    const fetchImpl = vi.fn(async (url: URL | RequestInfo) => {
      const u = String(url)
      if (u.includes('/search')) return Response.json({ items: [{ id: { videoId: 'ccccccccccc' } }, { id: { videoId: 'ddddddddddd' } }] })
      return Response.json({ items: [ytVideo('ccccccccccc', 'PT50S'), ytVideo('ddddddddddd', 'PT8M')] })
    })
    const res = await handleYoutube(req('op=search&kind=short&q=gatos', '3.3.3.3'), { apiKey: 'k', fetchImpl: fetchImpl as typeof fetch })
    const body = await res.json()
    expect(body.items.map((v: { externalId: string }) => v.externalId)).toEqual(['ccccccccccc'])
  })

  it('traduz cota excedida', async () => {
    const fetchImpl = vi.fn(async () => Response.json({ error: { errors: [{ reason: 'quotaExceeded' }] } }, { status: 403 }))
    const res = await handleYoutube(req('op=categories&region=US', '4.4.4.4'), { apiKey: 'k', fetchImpl: fetchImpl as typeof fetch })
    expect(res.status).toBe(429)
    expect((await res.json()).error.code).toBe('QUOTA_EXCEEDED')
  })

  it('limita requisições por IP', async () => {
    let last = 200
    for (let i = 0; i < 95; i++) last = (await handleYoutube(req('op=nada', '9.9.9.9'), { apiKey: 'k' })).status
    expect(last).toBe(429)
  })
})

describe('oEmbed', () => {
  it('recusa URLs que não são vídeos suportados (evita SSRF)', async () => {
    const fetchImpl = vi.fn()
    for (const u of ['http://169.254.169.254/latest', 'https://exemplo.com/pagina', 'https://exemplo.com/a.mp4']) {
      const res = await handleOEmbed(new Request(`http://localhost/api/oembed?url=${encodeURIComponent(u)}`), fetchImpl as unknown as typeof fetch)
      expect(res.status).toBe(400)
    }
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('consulta apenas o endpoint oficial', async () => {
    const fetchImpl = vi.fn(async (url: URL | RequestInfo) => {
      expect(String(url).startsWith('https://vimeo.com/api/oembed.json')).toBe(true)
      return Response.json({ title: 'Filme', author_name: 'Autor', thumbnail_url: 'https://i.vimeocdn.com/x.jpg' })
    })
    const res = await handleOEmbed(new Request('http://localhost/api/oembed?url=https://vimeo.com/76979871'), fetchImpl as typeof fetch)
    expect(await res.json()).toEqual({ title: 'Filme', authorName: 'Autor', thumbnail: 'https://i.vimeocdn.com/x.jpg' })
  })
})
