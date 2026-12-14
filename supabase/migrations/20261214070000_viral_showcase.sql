-- Vitrine viral: vídeos do TikTok escolhidos pelo admin, mostrados pelo player oficial do TikTok.
-- O NEXUS guarda só o número do vídeo e o @ do criador (nunca o arquivo), o produto ligado e o
-- link da loja. Cliques em "Ver na loja" contam uma vez por usuário por dia, sem IP.

create table public.viral_videos (
  id uuid primary key default gen_random_uuid(),
  tiktok_video_id text not null unique check (tiktok_video_id ~ '^[0-9]{8,25}$'),
  author_handle text not null check (author_handle ~ '^[A-Za-z0-9._]{2,24}$'),
  title text not null check (char_length(title) between 1 and 160),
  notes text check (notes is null or char_length(notes) <= 600),
  product_id uuid references public.products (id) on delete set null,
  category_id uuid references public.categories (id) on delete set null,
  shop_url text check (shop_url is null or (shop_url ~ '^https://' and char_length(shop_url) <= 2048)),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.viral_videos (is_published, created_at desc);
create index on public.viral_videos (category_id);
create index on public.viral_videos (product_id);

create trigger trg_viral_videos_updated before update on public.viral_videos
  for each row execute function public.set_updated_at();
-- Toda mudança vai para admin_logs (mesmo gatilho do catálogo).
create trigger trg_log_viral_videos after insert or update or delete on public.viral_videos
  for each row execute function public.log_catalog_change();

alter table public.viral_videos enable row level security;
create policy viral_videos_read on public.viral_videos for select to authenticated
  using (is_published or (select public.is_admin()));
create policy viral_videos_admin_insert on public.viral_videos for insert to authenticated
  with check ((select public.is_admin()));
create policy viral_videos_admin_update on public.viral_videos for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy viral_videos_admin_delete on public.viral_videos for delete to authenticated
  using ((select public.is_admin()));

-- Cliques: só as funções abaixo leem e gravam. Nenhum acesso direto do cliente.
create table public.viral_video_clicks (
  video_id uuid not null references public.viral_videos (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default ((now() at time zone 'America/Sao_Paulo')::date),
  primary key (video_id, user_id, day)
);
create index on public.viral_video_clicks (day);
alter table public.viral_video_clicks enable row level security;

-- Conta o clique (uma vez por pessoa por dia) e devolve o link da loja, ou null.
create or replace function public.record_viral_click(p_video uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_url text;
begin
  if v_uid is null or p_video is null then return null; end if;
  select v.shop_url into v_url from public.viral_videos v
   where v.id = p_video and v.is_published and v.shop_url is not null;
  if v_url is null then return null; end if;
  insert into public.viral_video_clicks (video_id, user_id) values (p_video, v_uid)
    on conflict do nothing;
  return v_url;
end $$;

-- Ranking: total de pessoas que clicaram por vídeo publicado nos últimos N dias (1 a 90).
-- Devolve só números por vídeo, nunca quem clicou.
create or replace function public.viral_ranking(p_days integer)
returns table (video_id uuid, clicks bigint)
language sql stable security definer set search_path = '' as $$
  select c.video_id, count(*)::bigint
    from public.viral_video_clicks c
    join public.viral_videos v on v.id = c.video_id
   where (v.is_published or public.is_admin())
     and auth.uid() is not null
     and c.day >= (now() at time zone 'America/Sao_Paulo')::date - least(greatest(coalesce(p_days, 30), 1), 90)
   group by c.video_id
$$;

revoke all on public.viral_videos, public.viral_video_clicks from public, anon;
revoke all on public.viral_video_clicks from authenticated;
revoke truncate, trigger, references on public.viral_videos from authenticated;
grant select, insert, update, delete on public.viral_videos to authenticated;
revoke execute on function public.record_viral_click(uuid), public.viral_ranking(integer) from public, anon;
grant execute on function public.record_viral_click(uuid), public.viral_ranking(integer) to authenticated;
