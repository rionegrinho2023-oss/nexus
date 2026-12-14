-- Fase 4: Studio IA, Autopilot e limite de uso da IA.
-- Rodar depois de 20261214000000_schema.sql e 20261214010000_catalog.sql.

-- Registro de uso da IA. Só a função ai_take_quota grava aqui (o usuário não insere direto),
-- então o limite diário não pode ser burlado pelo navegador.
create table public.ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('studio', 'autopilot', 'produto')),
  created_at timestamptz not null default now()
);
create index on public.ai_usage (user_id, created_at desc);
alter table public.ai_usage enable row level security;
create policy ai_usage_select_own on public.ai_usage for select to authenticated
  using (user_id = (select auth.uid()));

-- Textos gerados no Studio IA (histórico do usuário).
create table public.ai_generations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  kind text not null check (char_length(kind) between 1 and 40),
  input jsonb not null default '{}'::jsonb check (octet_length(input::text) <= 8000),
  output jsonb not null default '{}'::jsonb check (octet_length(output::text) <= 40000),
  created_at timestamptz not null default now()
);
create index on public.ai_generations (user_id, created_at desc);
alter table public.ai_generations enable row level security;
create policy ai_generations_select_own on public.ai_generations for select to authenticated
  using (user_id = (select auth.uid()));
create policy ai_generations_insert_own on public.ai_generations for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy ai_generations_delete_own on public.ai_generations for delete to authenticated
  using (user_id = (select auth.uid()));
revoke update on public.ai_generations from authenticated;

-- Campanhas do Autopilot: o plano gerado fica em content (limite de tamanho).
alter table public.campaigns
  add constraint campaigns_content_size check (octet_length(content::text) <= 60000),
  add constraint campaigns_audience_len check (audience is null or char_length(audience) <= 500),
  add constraint campaigns_platform_len check (platform is null or char_length(platform) <= 200),
  add constraint campaigns_style_len check (style is null or char_length(style) <= 80);

-- Reserva 1 uso de IA se o usuário ainda tem saldo nas últimas 24 h.
-- Limite: 30 por dia (admin: 200). Trava por usuário evita corrida entre pedidos simultâneos.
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
  if p_kind not in ('studio', 'autopilot', 'produto') then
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

-- O Supabase concede privilégios padrão a anon em tabelas novas.
revoke all on public.ai_usage, public.ai_generations from anon;
