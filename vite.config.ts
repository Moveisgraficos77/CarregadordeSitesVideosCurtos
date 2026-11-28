/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { handleOEmbed } from './server/oembed.js'
import { handleYoutube } from './server/youtube.js'

/** Em desenvolvimento, atende /api/* com os mesmos handlers das funções da Vercel. */
function devApi(env: Record<string, string>): Plugin {
  const routes: Record<string, (req: Request) => Promise<Response> | Response> = {
    '/api/youtube': (req) => handleYoutube(req, { apiKey: env.YOUTUBE_API_KEY }),
    '/api/oembed': (req) => handleOEmbed(req),
    '/api/health': () => Response.json({ youtube: Boolean(env.YOUTUBE_API_KEY) }),
  }
  const handle = async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const route = routes[url.pathname]
    if (!route) return next()
    const headers = new Headers()
    for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v)
    const response = await route(new Request(url, { method: req.method, headers }))
    res.statusCode = response.status
    response.headers.forEach((v, k) => res.setHeader(k, v))
    res.end(Buffer.from(await response.arrayBuffer()))
  }
  return {
    name: 'nexora-dev-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => void handle(req, res, next))
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => void handle(req, res, next))
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react(), tailwindcss(), devApi(env)],
    build: {
      chunkSizeWarningLimit: 700,
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/test/setup.ts'],
      include: ['tests/**/*.test.{ts,tsx}', 'src/**/*.test.{ts,tsx}'],
      css: false,
    },
  }
})
