-- =============================================================================
-- NEXUS — Fase 3: catálogo, favoritos, links de afiliado, vídeos e auditoria
-- =============================================================================

-- ---------- Produtos ----------
alter table public.products
  add column affiliate_program_url text
    check (affiliate_program_url is null or (affiliate_program_url ~ '^https://' and char_length(affiliate_program_url) <= 2048)),
  add column favorites_count integer not null default 0 check (favorites_count >= 0),
  add constraint products_commission_lte_price check (commission_cents <= price_cents),
  add constraint products_description_len check (description is null or char_length(description) <= 5000),
  add constraint products_image_len check (image_url is null or char_length(image_url) <= 2048),
  add constraint products_platform_len check (char_length(source_platform) between 1 and 60);

create index products_published_popularity_idx on public.products (is_published, popularity desc);

-- ---------- Vídeos e materiais: links https externos (YouTube, Drive, CDN) ----------
alter table public.videos
  add column video_url text check (video_url is null or (video_url ~ '^https://' and char_length(video_url) <= 2048)),
  add column thumbnail_url text check (thumbnail_url is null or (thumbnail_url ~ '^https://' and char_length(thumbnail_url) <= 2048)),
  add constraint videos_title_len check (char_length(title) between 1 and 160),
  add constraint videos_description_len check (description is null or char_length(description) <= 2000),
  add constraint videos_format_len check (format is null or char_length(format) <= 40),
  add constraint videos_style_len check (style is null or char_length(style) <= 40);

alter table public.promo_materials
  add column file_url text check (file_url is null or (file_url ~ '^https://' and char_length(file_url) <= 2048)),
  add constraint promo_title_len check (char_length(title) between 1 and 160),
  add constraint promo_kind_len check (char_length(kind) between 1 and 40);

alter table public.categories
  add constraint categories_slug_len check (char_length(slug) <= 80);

-- ---------- Contador de favoritos (o usuário não escreve em products) ----------
create or replace function public.sync_favorites_count()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.products set favorites_count = favorites_count + 1 where id = new.product_id;
  elsif tg_op = 'DELETE' then
    update public.products set favorites_count = greatest(favorites_count - 1, 0) where id = old.product_id;
  end if;
  return null;
end $$;

create trigger trg_favorites_count after insert or delete on public.favorites
  for each row execute function public.sync_favorites_count();

-- ---------- Favoritos e links: só em produtos publicados ----------
drop policy favorites_own on public.favorites;
create policy favorites_select on public.favorites for select to authenticated
  using (user_id = (select auth.uid()));
create policy favorites_insert on public.favorites for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.products p where p.id = product_id and p.is_published)
  );
create policy favorites_delete on public.favorites for delete to authenticated
  using (user_id = (select auth.uid()));
revoke update on public.favorites from authenticated;

drop policy affiliate_links_own on public.affiliate_links;
create policy affiliate_links_select on public.affiliate_links for select to authenticated
  using (user_id = (select auth.uid()));
create policy affiliate_links_insert on public.affiliate_links for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.products p where p.id = product_id and p.is_published)
  );
create policy affiliate_links_update on public.affiliate_links for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy affiliate_links_delete on public.affiliate_links for delete to authenticated
  using (user_id = (select auth.uid()));
-- Usuário só troca a URL; produto e dono não mudam depois de criados.
revoke update on public.affiliate_links from authenticated;
grant update (url) on public.affiliate_links to authenticated;

-- ---------- Auditoria automática do catálogo ----------
-- Toda criação, edição ou exclusão em produtos, categorias, vídeos e materiais vai para
-- admin_logs, mesmo que alguém use a API direto. Mudança só de contadores não é registrada.
create or replace function public.log_catalog_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_new jsonb := case when tg_op = 'DELETE' then null else to_jsonb(new) end;
  v_old jsonb := case when tg_op = 'INSERT' then null else to_jsonb(old) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_ignore text[] := array['favorites_count', 'popularity', 'updated_at'];
  v_changed text[];
begin
  if tg_op = 'UPDATE' then
    select coalesce(array_agg(k order by k), '{}') into v_changed
      from jsonb_object_keys(v_new) k
     where not (k = any (v_ignore)) and (v_new -> k) is distinct from (v_old -> k);
    if cardinality(v_changed) = 0 then return null; end if;
  end if;

  insert into public.admin_logs (admin_id, action, target_type, target_id, details)
  values (
    auth.uid(),
    lower(tg_op),
    tg_table_name,
    v_row ->> 'id',
    jsonb_strip_nulls(jsonb_build_object(
      'name', coalesce(v_row ->> 'name', v_row ->> 'title'),
      'changed', case when tg_op = 'UPDATE' then to_jsonb(v_changed) end
    ))
  );
  return null;
end $$;

create trigger trg_log_products after insert or update or delete on public.products
  for each row execute function public.log_catalog_change();
create trigger trg_log_categories after insert or update or delete on public.categories
  for each row execute function public.log_catalog_change();
create trigger trg_log_videos after insert or update or delete on public.videos
  for each row execute function public.log_catalog_change();
create trigger trg_log_promo after insert or update or delete on public.promo_materials
  for each row execute function public.log_catalog_change();

-- ---------- Permissões ----------
revoke execute on function public.sync_favorites_count() from public, anon, authenticated;
revoke execute on function public.log_catalog_change() from public, anon, authenticated;
-- O Supabase concede privilégios padrão a anon em objetos novos: reforça o bloqueio.
revoke all on all tables in schema public from anon;
grant select on public.plans, public.categories to anon;
