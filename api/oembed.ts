import { handleOEmbed } from '../server/oembed.js'

/** Função serverless da Vercel: metadados oEmbed de links individuais (YouTube, Vimeo, TikTok). */
export function GET(request: Request): Promise<Response> {
  return handleOEmbed(request)
}
