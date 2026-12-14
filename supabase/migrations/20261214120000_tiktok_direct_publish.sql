-- =============================================================================
-- NEXUS — Produto do TikTok Shop publicado direto, sem preço e sem comissão
-- Produto vindo de vídeo do TikTok pode ser publicado sem preço e comissão desde
-- que tenha o link do produto no TikTok Shop (o marketplace mostra "Ver no TikTok Shop").
-- Qualquer outro produto continua precisando de preço e comissão para publicar.
-- =============================================================================

alter table public.products
  drop constraint if exists products_published_has_price;
alter table public.products
  add constraint products_published_has_price
    check (
      not is_published
      or (price_cents is not null and commission_cents is not null)
      or (source_tiktok_video_id is not null and affiliate_program_url is not null)
    );

notify pgrst, 'reload schema';
