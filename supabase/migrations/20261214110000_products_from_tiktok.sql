-- =============================================================================
-- NEXUS — Produto automático a partir do vídeo importado do TikTok
-- Preço e comissão podem ficar vazios (nunca inventados). Produto sem preço ou
-- sem comissão não pode ser publicado. needs_review marca o que o admin precisa
-- conferir. source_tiktok_video_id evita criar o mesmo produto duas vezes.
-- =============================================================================

alter table public.products
  alter column price_cents drop not null,
  alter column commission_cents drop not null,
  add column if not exists needs_review boolean not null default false,
  add column if not exists source_tiktok_video_id text unique
    check (source_tiktok_video_id is null or source_tiktok_video_id ~ '^[0-9]{8,25}$');

alter table public.products
  drop constraint if exists products_published_has_price;
alter table public.products
  add constraint products_published_has_price
    check (not is_published or (price_cents is not null and commission_cents is not null));

create index if not exists products_needs_review_idx on public.products (needs_review) where needs_review;

notify pgrst, 'reload schema';
