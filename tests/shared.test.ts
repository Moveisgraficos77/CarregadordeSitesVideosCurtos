import { describe, expect, it } from 'vitest'
import { formatDuration, parseIsoDuration } from '../shared/duration'
import { parseVideoLink } from '../shared/links'

describe('duração', () => {
  it('converte ISO 8601', () => {
    expect(parseIsoDuration('PT1H2M3S')).toBe(3723)
    expect(parseIsoDuration('PT45S')).toBe(45)
    expect(parseIsoDuration('P1DT1S')).toBe(86401)
    expect(parseIsoDuration('xyz')).toBeUndefined()
  })
  it('formata', () => {
    expect(formatDuration(3723)).toBe('1:02:03')
    expect(formatDuration(65)).toBe('1:05')
    expect(formatDuration(undefined)).toBe('')
  })
})

describe('parseVideoLink', () => {
  it('reconhece YouTube em vários formatos', () => {
    for (const u of [
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtu.be/dQw4w9WgXcQ',
      'https://youtube.com/shorts/dQw4w9WgXcQ?feature=share',
      'https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=10',
    ]) {
      expect(parseVideoLink(u)).toMatchObject({ platform: 'youtube', externalId: 'dQw4w9WgXcQ' })
    }
  })
  it('reconhece Vimeo, TikTok e arquivos diretos', () => {
    expect(parseVideoLink('https://vimeo.com/76979871')).toMatchObject({ platform: 'vimeo', externalId: '76979871' })
    expect(parseVideoLink('https://www.tiktok.com/@user/video/7234567890123456789')).toMatchObject({
      platform: 'tiktok',
      externalId: '7234567890123456789',
    })
    expect(parseVideoLink('https://exemplo.com/videos/clip.mp4')).toMatchObject({ platform: 'file' })
  })
  it('não trata páginas comuns como vídeo', () => {
    expect(parseVideoLink('https://exemplo.com/pagina')).toBeNull()
    expect(parseVideoLink('https://www.youtube.com/@canal')).toBeNull()
    expect(parseVideoLink('http://exemplo.com/clip.mp4')).toBeNull()
    expect(parseVideoLink('javascript:alert(1)')).toBeNull()
    expect(parseVideoLink('não é url')).toBeNull()
  })
})
