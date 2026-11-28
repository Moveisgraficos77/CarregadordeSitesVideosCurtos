import { beforeEach, describe, expect, it } from 'vitest'
import type { Video } from '../shared/types'
import { fetchComposite, interleave } from '../src/lib/compositeFeed'
import { activeSources } from '../src/providers/registry'
import { createDefaultState } from '../src/store/defaults'
import { mergeStates } from '../src/store/merge'
import { actions, getState, isProviderVisible, normalizeState, replaceState } from '../src/store/store'

const v = (id: string, provider: Video['provider'] = 'youtube'): Video => ({
  id: `${provider}:youtube:${id}`,
  provider,
  platform: 'youtube',
  externalId: id,
  title: id,
  channelTitle: 'c',
  thumbnail: '',
  originalUrl: 'https://youtube.com',
  kind: 'long',
  embeddable: true,
})

beforeEach(() => replaceState(createDefaultState()))

describe('store local', () => {
  it('curte e descurte sem login', () => {
    expect(actions.toggleLike(v('a'))).toBe(true)
    expect(getState().likes['youtube:youtube:a']).toBeDefined()
    expect(actions.toggleLike(v('a'))).toBe(false)
    expect(getState().likes['youtube:youtube:a']).toBeUndefined()
  })

  it('persiste no localStorage', async () => {
    actions.toggleSave(v('b'))
    await new Promise((r) => setTimeout(r, 200))
    const raw = JSON.parse(localStorage.getItem('nexora:state:v1')!)
    expect(raw.saved['youtube:youtube:b']).toBeDefined()
  })

  it('desativar o YouTube remove a fonte dos feeds', () => {
    expect(activeSources(getState(), 'inShorts').map((s) => s.providerId)).toContain('youtube')
    actions.updateSource('youtube', { enabled: false })
    expect(activeSources(getState(), 'inShorts').map((s) => s.providerId)).not.toContain('youtube')
    expect(isProviderVisible(getState(), 'youtube')).toBe(false)
  })

  it('ocultar a plataforma remove de todos os contextos', () => {
    actions.updateSource('demo', { hidden: true })
    expect(activeSources(getState(), 'inLong').map((s) => s.providerId)).not.toContain('demo')
    expect(activeSources(getState(), 'inSearch').map((s) => s.providerId)).not.toContain('demo')
  })

  it('altera prioridade', () => {
    actions.moveSource('demo', -1)
    expect(activeSources(getState(), 'inLong').map((s) => s.providerId)).toEqual(['youtube', 'demo', 'links'])
  })

  it('listas personalizadas', () => {
    const id = actions.createList('Favoritos')
    actions.toggleInList(id, v('c'))
    expect(getState().lists[0].items).toHaveLength(1)
    actions.toggleInList(id, v('c'))
    expect(getState().lists[0].items).toHaveLength(0)
  })

  it('normaliza estado corrompido', () => {
    const s = normalizeState({ likes: 'x', sources: [{ providerId: 'youtube', enabled: false }] })
    expect(s.likes).toEqual({})
    expect(s.sources.find((x) => x.providerId === 'youtube')!.enabled).toBe(false)
    expect(s.sources).toHaveLength(3)
  })

  it('mescla dados anônimos com a conta', () => {
    const local = createDefaultState()
    local.likes = { a: { video: v('a'), at: 1 } }
    const merged = mergeStates(local, { likes: { b: { video: v('b'), at: 2 } } }, 0)
    expect(Object.keys(merged.likes).sort()).toEqual(['a', 'b'])
  })
})

describe('feed composto', () => {
  it('intercala sem duplicar', () => {
    expect(interleave([[v('a'), v('b')], [v('c'), v('a')]]).map((x) => x.externalId)).toEqual(['a', 'c', 'b'])
  })

  it('pagina por fonte e isola falhas', async () => {
    const feeds = [
      { key: 'ok', fetch: async (t?: string) => (t ? { items: [v('p2')] } : { items: [v('p1')], nextPageToken: 'T2' }) },
      { key: 'falha', fetch: async () => Promise.reject(new Error('fora do ar')) },
    ]
    const first = await fetchComposite(feeds, undefined)
    expect(first.items.map((x) => x.externalId)).toEqual(['p1'])
    expect(first.errors).toHaveLength(1)
    const second = await fetchComposite(feeds, first.nextPageToken)
    expect(second.items.map((x) => x.externalId)).toEqual(['p2'])
    expect(second.nextPageToken).toBeUndefined()
  })
})
