-- Vitrine viral: o admin marca os vídeos feitos com IA, para o filtro "Feito com IA".
-- Rodar depois de 20261214120000_tiktok_direct_publish.sql. Pode rodar mais de uma vez.
-- Só o admin grava (políticas de update que já existem); o afiliado só lê vídeo publicado.
alter table public.viral_videos
  add column if not exists made_with_ai boolean not null default false;

create index if not exists viral_videos_made_with_ai_idx
  on public.viral_videos (created_at desc)
  where is_published and made_with_ai;
