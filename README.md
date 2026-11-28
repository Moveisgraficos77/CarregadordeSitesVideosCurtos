# NEXORA — Todo vídeo. Um só lugar.

Central pessoal de vídeos: Shorts em feed vertical imersivo, vídeos completos com player dedicado, pesquisa unificada, biblioteca e fontes totalmente configuráveis. Funciona **sem conta**; o login (Supabase) é opcional e serve para sincronizar dados entre aparelhos.

> Web app (React + Vite) preparado para virar app nativo Android/iOS com Capacitor.

## Funcionalidades

| Área | O que faz |
| --- | --- |
| **Início** | Destaques, "Continuar assistindo", Shorts e vídeos completos das suas fontes |
| **Shorts** | Feed vertical com snap, carregamento progressivo, autoplay mudo, pausa automática fora da tela, curtir/salvar/compartilhar, link para o original, controle de fontes, atalhos ↑ ↓ e M |
| **Vídeos completos** | Pesquisa, categorias, filtros de duração e ordem, paginação infinita |
| **Assistir** | Player adaptado ao provedor, retoma de onde parou, listas, relacionados (mesmo canal) |
| **Explorar** | Pesquisa em todas as fontes marcadas para pesquisa, com cancelamento de buscas antigas |
| **Biblioteca** | Curtidos, Salvos, Histórico e Listas personalizadas |
| **Minhas fontes** | Adicionar/remover, ativar, escolher onde aparecem (Shorts, completos, pesquisa), prioridade, ocultar plataforma, canais do YouTube, temas e links individuais |
| **Configurações** | Autoplay, som inicial, economia de dados, região, exportar/importar/apagar dados |
| **Perfil** | Status da sincronização e sair (quando autenticado) |

## Fontes (arquitetura `VideoSourceProvider`)

Cada provedor (`src/providers/`) declara id, nome, recursos, mecanismo de reprodução, limitações e implementa `fetchShorts`, `fetchLong`, `search`, `related` e `getVideo` com paginação. O feed (`useFeed`) combina as fontes ativas por prioridade, isola falhas de cada uma e respeita fontes desativadas/ocultas.

| Fonte | Estado | Como reproduz |
| --- | --- | --- |
| **YouTube** | Pronto (requer `YOUTUBE_API_KEY`) | YouTube Data API v3 + IFrame Player oficial. Shorts = vídeos de até 3 min. Canais seguidos usam a playlist de uploads (custo baixo de cota) |
| **Meus links** | Pronto | Links individuais do YouTube, Vimeo, TikTok (players oficiais via oEmbed) ou arquivos `.mp4/.webm` diretos (HTML5) |
| **Demonstração** | Pronto | 3 filmes abertos da Blender Foundation (CC BY) via Wikimedia Commons |
| TikTok / Vimeo (feeds), Instagram | Não disponível | Sem API pública para feeds de terceiros. Exibido como informação em *Minhas fontes* |

Não há scraping, extração de streams, bypass de DRM/paywall nem re-hospedagem. Páginas comuns não são tratadas como vídeo. Curtidas ficam na Nexora e não são enviadas à plataforma original.

## Estrutura

```
api/            Funções serverless da Vercel (youtube, oembed, health)
server/         Lógica das funções: validação (zod), rate limit, cache, erros
shared/         Tipos e utilitários usados por frontend e servidor
src/providers/  VideoSourceProvider: youtube, links, demo, registro
src/store/      Estado local persistido (localStorage) + mescla para sync
src/lib/        API client, Supabase, autenticação, sincronização
src/players/    Player por plataforma (YouTube IFrame API, Vimeo, TikTok, HTML5)
src/pages/      Telas
supabase/       Migração SQL com tabelas e políticas RLS
tests/          Testes (Vitest + Testing Library)
```

## Rodando localmente

Requisitos: Node 20+.

```bash
npm install
cp .env.example .env.local   # preencha as variáveis (todas opcionais)
npm run dev                  # http://localhost:5173 — /api/* já funciona no dev
```

Sem nenhuma variável, a Nexora abre com a fonte de demonstração e mostra avisos claros sobre o que falta configurar.

Outros comandos:

```bash
npm test          # testes
npm run typecheck # TypeScript
npm run lint      # oxlint
npm run build     # build de produção em dist/
npm run preview   # serve o build (com /api/*)
```

## Variáveis de ambiente

| Variável | Onde | Para quê |
| --- | --- | --- |
| `YOUTUBE_API_KEY` | **Somente servidor** | YouTube Data API v3. Nunca use prefixo `VITE_` |
| `VITE_SUPABASE_URL` | Frontend | URL do projeto Supabase |
| `VITE_SUPABASE_ANON_KEY` | Frontend | Chave pública "anon" (segura por causa do RLS). Nunca use a `service_role` |
| `VITE_API_BASE_URL` | Frontend (opcional) | Domínio das funções `/api` quando o app roda fora da Vercel (ex.: Capacitor) |

### Chave do YouTube

1. [Google Cloud Console](https://console.cloud.google.com/) → crie um projeto.
2. *APIs e serviços → Biblioteca* → ative **YouTube Data API v3**.
3. *Credenciais → Criar credenciais → Chave de API*. Restrinja a chave à YouTube Data API v3.
4. Cota padrão: 10.000 unidades/dia. Busca = 100 unidades; em alta, canais e detalhes = 1. As respostas são cacheadas (memória + CDN da Vercel).

### Supabase

1. Crie um projeto em [supabase.com](https://supabase.com).
2. Rode a migração `supabase/migrations/20261128000000_nexora_init.sql` (SQL Editor ou `supabase db push`).
3. *Authentication → URL Configuration*: adicione a URL do site (ex.: `https://seu-projeto.vercel.app`) em *Site URL* e *Redirect URLs*.
4. Copie *Project URL* e *anon public key* para `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.

Tabelas: `profiles`, `user_preferences`, `liked_videos`, `saved_videos`, `watch_history`, `playlists`, `playlist_items`. Todas com RLS: cada usuário só lê e escreve as próprias linhas (`auth.uid() = user_id`; itens de lista conferem o dono da lista).

Ao entrar, os dados locais anônimos são **unidos** aos da conta (nada é perdido) e mudanças seguintes são sincronizadas automaticamente.

## Publicando na Vercel

1. Importe o repositório em [vercel.com/new](https://vercel.com/new). O `vercel.json` já define framework Vite, `dist/`, rewrites de SPA (exceto `/api`) e headers.
2. Em *Settings → Environment Variables*, adicione `YOUTUBE_API_KEY`, `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
3. Faça o deploy. Verifique `https://seu-dominio/api/health` → `{"youtube": true}`.
4. Atualize as URLs de redirecionamento no Supabase com o domínio final.

## App nativo (Capacitor)

```bash
npm i @capacitor/android
npx cap add android
# defina VITE_API_BASE_URL=https://seu-dominio.vercel.app no .env.local
npm run cap:sync
npx cap open android
```

## Limitações conhecidas

- O YouTube não expõe um feed "Shorts" oficial: Shorts são vídeos de até 3 min vindos de canais seguidos e de buscas por tema.
- A API do YouTube removeu "vídeos relacionados"; a Nexora mostra vídeos do mesmo canal.
- Cota diária da API limita o volume de buscas; o cache reduz o consumo.
- O rate limit das funções é por instância (em memória). Para limites globais, use Vercel KV/Upstash.
- A sincronização usa "última escrita vence" para preferências; exclusões feitas em outro aparelho podem reaparecer na primeira mescla após o login.
- Notificações de novos vídeos ainda não foram implementadas (próximo passo natural com Capacitor + verificação periódica dos canais).
