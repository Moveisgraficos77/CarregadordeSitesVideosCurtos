/** Informa quais integrações do servidor estão configuradas (sem expor valores). */
export function GET(): Response {
  return Response.json(
    { youtube: Boolean(process.env.YOUTUBE_API_KEY) },
    { headers: { 'cache-control': 'no-store' } },
  )
}
