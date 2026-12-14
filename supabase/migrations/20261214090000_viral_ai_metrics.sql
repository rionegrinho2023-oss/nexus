-- Vitrine viral: métricas reais, transcrição, insight viral e multiplicador de roteiros.
-- Rodar depois de 20261214070000_viral_showcase.sql e 20261214080000_explicit_grants.sql.
-- Pode rodar mais de uma vez.
--
-- Regra: o NEXUS nunca inventa número. As métricas são copiadas pelo admin de uma fonte
-- (ex.: TikTok Shop, Kalodata, FastMoss) e só valem com a fonte e a data da coleta.

-- ---------- 1) Métricas e transcrição do vídeo (só o admin grava, pelas políticas que já existem) ----------
alter table public.viral_videos
  add column if not exists revenue_cents bigint check (revenue_cents is null or revenue_cents >= 0),
  add column if not exists sales_count bigint check (sales_count is null or sales_count >= 0),
  add column if not exists views_count bigint check (views_count is null or views_count >= 0),
  add column if not exists likes_count bigint check (likes_count is null or likes_count >= 0),
  add column if not exists metrics_source text check (metrics_source is null or char_length(metrics_source) between 2 and 80),
  add column if not exists metrics_collected_on date,
  add column if not exists transcript text check (transcript is null or char_length(transcript) <= 20000);

alter table public.viral_videos drop constraint if exists viral_videos_metrics_need_source;
alter table public.viral_videos add constraint viral_videos_metrics_need_source check (
  (revenue_cents is null and sales_count is null and views_count is null and likes_count is null)
  or (metrics_source is not null and metrics_collected_on is not null)
);

-- ---------- 2) Insight viral guardado (um por vídeo, igual para todos) ----------
-- Só o servidor grava (chave secreta), depois de gerar com a IA. O usuário só lê,
-- e só de vídeo publicado.
create table if not exists public.viral_video_insights (
  video_id uuid primary key references public.viral_videos (id) on delete cascade,
  content jsonb not null check (octet_length(content::text) <= 20000),
  -- updated_at do vídeo quando o insight foi gerado: se o admin mudar o vídeo, gera de novo.
  video_updated_at timestamptz not null,
  created_at timestamptz not null default now()
);
alter table public.viral_video_insights enable row level security;
drop policy if exists viral_video_insights_read on public.viral_video_insights;
create policy viral_video_insights_read on public.viral_video_insights for select to authenticated
  using (exists (
    select 1 from public.viral_videos v
     where v.id = video_id and (v.is_published or (select public.is_admin()))
  ));
revoke all on public.viral_video_insights from public, anon, authenticated;
grant select on public.viral_video_insights to authenticated;
grant select, insert, update, delete on public.viral_video_insights to service_role;

-- ---------- 3) Uso da IA na vitrine conta no limite diário ----------
alter table public.ai_usage drop constraint if exists ai_usage_kind_check;
alter table public.ai_usage add constraint ai_usage_kind_check
  check (kind in ('studio', 'autopilot', 'produto', 'vitrine'));

create or replace function public.ai_take_quota(p_kind text)
returns table (allowed boolean, used integer, daily_limit integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_limit integer;
  v_used integer;
begin
  if v_uid is null then
    raise exception 'não autenticado' using errcode = '42501';
  end if;
  if p_kind not in ('studio', 'autopilot', 'produto', 'vitrine') then
    raise exception 'tipo inválido' using errcode = '22023';
  end if;
  if p_kind = 'produto' and not public.is_admin() then
    raise exception 'sem permissão' using errcode = '42501';
  end if;

  v_limit := case when public.is_admin() then 200 else 30 end;
  perform pg_advisory_xact_lock(hashtext('ai_quota:' || v_uid::text));

  select count(*) into v_used from public.ai_usage
   where user_id = v_uid and created_at > now() - interval '24 hours';

  if v_used >= v_limit then
    return query select false, v_used, v_limit;
    return;
  end if;

  insert into public.ai_usage (user_id, kind) values (v_uid, p_kind);
  return query select true, v_used + 1, v_limit;
end;
$$;

revoke execute on function public.ai_take_quota(text) from public, anon;
grant execute on function public.ai_take_quota(text) to authenticated;

notify pgrst, 'reload schema';
