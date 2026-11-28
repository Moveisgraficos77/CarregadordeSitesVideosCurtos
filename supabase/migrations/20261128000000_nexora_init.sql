-- Nexora: esquema inicial
-- Todas as tabelas pertencem ao usuário autenticado e são protegidas por RLS.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  created_at timestamptz not null default now()
);

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  sources jsonb not null default '[]'::jsonb,
  settings jsonb not null default '{}'::jsonb,
  youtube jsonb not null default '{}'::jsonb,
  links jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  constraint user_preferences_size check (pg_column_size(links) < 1000000)
);

create table if not exists public.liked_videos (
  user_id uuid not null references auth.users (id) on delete cascade,
  video_id text not null check (char_length(video_id) between 1 and 600),
  video jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, video_id)
);

create table if not exists public.saved_videos (
  user_id uuid not null references auth.users (id) on delete cascade,
  video_id text not null check (char_length(video_id) between 1 and 600),
  video jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, video_id)
);

create table if not exists public.watch_history (
  user_id uuid not null references auth.users (id) on delete cascade,
  video_id text not null check (char_length(video_id) between 1 and 600),
  video jsonb not null,
  progress_seconds integer not null default 0 check (progress_seconds >= 0),
  watched_at timestamptz not null default now(),
  primary key (user_id, video_id)
);

create table if not exists public.playlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now()
);

create table if not exists public.playlist_items (
  playlist_id uuid not null references public.playlists (id) on delete cascade,
  video_id text not null check (char_length(video_id) between 1 and 600),
  video jsonb not null,
  position integer not null default 0,
  added_at timestamptz not null default now(),
  primary key (playlist_id, video_id)
);

create index if not exists liked_videos_user_created_idx on public.liked_videos (user_id, created_at desc);
create index if not exists saved_videos_user_created_idx on public.saved_videos (user_id, created_at desc);
create index if not exists watch_history_user_watched_idx on public.watch_history (user_id, watched_at desc);
create index if not exists playlists_user_idx on public.playlists (user_id);

-- RLS -----------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.liked_videos enable row level security;
alter table public.saved_videos enable row level security;
alter table public.watch_history enable row level security;
alter table public.playlists enable row level security;
alter table public.playlist_items enable row level security;

create policy "profiles: dono" on public.profiles
  for all to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "preferences: dono" on public.user_preferences
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "likes: dono" on public.liked_videos
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "saved: dono" on public.saved_videos
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "history: dono" on public.watch_history
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "playlists: dono" on public.playlists
  for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "playlist_items: dono da lista" on public.playlist_items
  for all to authenticated
  using (exists (select 1 from public.playlists p where p.id = playlist_id and p.user_id = (select auth.uid())))
  with check (exists (select 1 from public.playlists p where p.id = playlist_id and p.user_id = (select auth.uid())));

-- Cria o perfil automaticamente no cadastro ---------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
