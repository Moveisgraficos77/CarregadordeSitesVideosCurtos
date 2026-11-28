import { handleYoutube } from '../server/youtube.js'

/** Função serverless da Vercel: proxy seguro para a YouTube Data API v3. */
export function GET(request: Request): Promise<Response> {
  return handleYoutube(request, { apiKey: process.env.YOUTUBE_API_KEY })
}
