-- Vitrine viral: capa do vídeo, vinda do oEmbed oficial do TikTok quando o admin cola os links.
-- Rodar depois de 20261214090000_viral_ai_metrics.sql. Pode rodar mais de uma vez.
-- Só guarda o endereço https da imagem (nunca o arquivo). O TikTok pode expirar esse link;
-- aí o card volta a mostrar o fundo padrão.

alter table public.viral_videos
  add column if not exists thumbnail_url text
    check (thumbnail_url is null or (thumbnail_url ~ '^https://' and char_length(thumbnail_url) <= 2048));

notify pgrst, 'reload schema';
