import { act, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppRoutes } from '../src/App'
import { AuthProvider } from '../src/lib/auth'
import { ToastProvider } from '../src/lib/toast'
import { createDefaultState } from '../src/store/defaults'
import { actions, replaceState } from '../src/store/store'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  replaceState(createDefaultState())
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      Response.json({ error: { code: 'YOUTUBE_NOT_CONFIGURED', message: 'sem chave' } }, { status: 503 }),
    ),
  )
})

describe('app', () => {
  it('mostra vídeos da demonstração e avisa que o YouTube não está configurado', async () => {
    renderAt('/videos')
    expect(await screen.findByText('Big Buck Bunny', {}, { timeout: 4000 })).toBeInTheDocument()
    expect(screen.getByText(/integração não configurada/i)).toBeInTheDocument()
  })

  it('mostra mensagem quando as fontes não têm vídeos', async () => {
    actions.updateSource('demo', { enabled: false })
    actions.updateSource('youtube', { enabled: false })
    renderAt('/videos')
    expect(await screen.findByText(/Nenhum vídeo encontrado/i, {}, { timeout: 4000 })).toBeInTheDocument()
  })

  it('curte na página do vídeo sem login', async () => {
    renderAt('/assistir/demo%3Afile%3ASintel')
    const btn = await screen.findByRole('button', { name: /Curtir/ }, { timeout: 4000 })
    await act(async () => btn.click())
    expect(await screen.findByRole('button', { name: /Curtido/ })).toBeInTheDocument()
  })

  it('abre Minhas fontes', async () => {
    renderAt('/fontes')
    expect(await screen.findByRole('heading', { name: 'Minhas fontes' }, { timeout: 4000 })).toBeInTheDocument()
    expect(screen.getByText('Outras plataformas')).toBeInTheDocument()
  })
})
