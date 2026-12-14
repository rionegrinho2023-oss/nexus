-- =============================================================================
-- NEXUS — Fase 5: assinaturas (Stripe), créditos de vídeo, links rastreáveis,
-- Analytics, Radar e Laboratório de criativos.
-- Regras:
--  * Assinaturas, pagamentos e créditos só mudam pelo servidor (webhook com
--    service role) ou por funções que validam tudo por dentro.
--  * Clique em link rastreável é gravado por função (o visitante não lê nada).
--  * Usuário só vê os próprios eventos, links e testes. O Radar só devolve
--    totais por produto, nunca dados de outro usuário.
-- =============================================================================

-- ---------- Clientes e eventos do Stripe (só o servidor acessa) ----------
create table public.billing_customers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  stripe_customer_id text not null unique check (stripe_customer_id ~ '^cus_[A-Za-z0-9]+$'),
  created_at timestamptz not null default now()
);

create table public.stripe_events (
  id text primary key check (id ~ '^evt_[A-Za-z0-9]+$'),
  type text not null,
  processed_at timestamptz not null default now()
);

-- Registro de quais faturas já recarregaram os créditos do plano (evita recarga dupla).
create table public.credit_allowance_log (
  key text primary key check (char_length(key) between 8 and 128),
  user_id uuid not null references auth.users (id) on delete cascade,
  amount integer not null check (amount >= 0),
  created_at timestamptz not null default now()
);

alter table public.billing_customers enable row level security;
alter table public.stripe_events enable row level security;
alter table public.credit_allowance_log enable row level security;
-- Sem políticas: só a service role (que ignora RLS) acessa.
revoke all on public.billing_customers, public.stripe_events, public.credit_allowance_log from anon, authenticated;

-- Renovação: completa o saldo de vídeos até o limite do plano (não acumula de um mês
-- para o outro). Idempotente pela chave (ex.: "invoice:in_123"). Só o servidor chama.
create or replace function public.apply_plan_allowance(p_user uuid, p_target integer, p_reason text, p_key text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_balance integer;
  v_diff integer;
begin
  if p_target is null or p_target < 0 or p_target > 10000 then raise exception 'invalid_amount' using errcode = '22023'; end if;

  select balance into v_balance from public.credits where user_id = p_user for update;
  if not found then raise exception 'wallet_not_found' using errcode = 'P0002'; end if;

  v_diff := greatest(p_target - v_balance, 0);
  insert into public.credit_allowance_log (key, user_id, amount) values (p_key, p_user, v_diff)
    on conflict (key) do nothing;
  if not found then return v_balance; end if; -- já aplicado antes

  if v_diff > 0 then
    update public.credits set balance = balance + v_diff, updated_at = now() where user_id = p_user
      returning balance into v_balance;
    insert into public.credit_transactions (user_id, amount, kind, reason, idempotency_key, balance_after)
      values (p_user, v_diff, 'grant', left(p_reason, 200), p_key, v_balance);
  end if;
  return v_balance;
end $$;

-- Admin: adiciona ou remove créditos de um usuário, com motivo. Saldo nunca fica negativo.
create or replace function public.admin_adjust_credits(p_user uuid, p_amount integer, p_reason text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_balance integer;
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_amount is null or p_amount = 0 or abs(p_amount) > 10000 then raise exception 'invalid_amount' using errcode = '22023'; end if;
  if char_length(v_reason) < 3 or char_length(v_reason) > 200 then raise exception 'invalid_reason' using errcode = '22023'; end if;

  select balance into v_balance from public.credits where user_id = p_user for update;
  if not found then raise exception 'wallet_not_found' using errcode = 'P0002'; end if;
  if v_balance + p_amount < 0 then raise exception 'insufficient_credits' using errcode = 'P0001'; end if;

  update public.credits set balance = balance + p_amount, updated_at = now() where user_id = p_user
    returning balance into v_balance;
  insert into public.credit_transactions (user_id, amount, kind, reason, idempotency_key, balance_after)
    values (p_user, p_amount, 'adjustment', v_reason, 'admin:' || gen_random_uuid()::text, v_balance);
  insert into public.admin_logs (admin_id, action, target_type, target_id, details)
    values (auth.uid(), 'credits.adjust', 'user', p_user::text,
            jsonb_build_object('amount', p_amount, 'reason', v_reason, 'balance_after', v_balance));
  return v_balance;
end $$;

-- ---------- Laboratório de criativos ----------
create table public.creative_tests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 120),
  status text not null default 'running' check (status in ('running', 'finished')),
  created_at timestamptz not null default now()
);
create index on public.creative_tests (user_id, created_at desc);

alter table public.creative_assets
  add column test_id uuid references public.creative_tests (id) on delete cascade,
  add column body text check (body is null or char_length(body) <= 5000);
alter table public.creative_assets
  add constraint creative_assets_title_len check (char_length(title) between 1 and 160),
  add constraint creative_assets_kind_len check (char_length(kind) between 1 and 40);
create index on public.creative_assets (test_id);

alter table public.creative_tests enable row level security;
create policy creative_tests_select on public.creative_tests for select to authenticated
  using (user_id = (select auth.uid()));
create policy creative_tests_insert on public.creative_tests for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.products p where p.id = product_id and p.is_published)
  );
create policy creative_tests_update on public.creative_tests for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy creative_tests_delete on public.creative_tests for delete to authenticated
  using (user_id = (select auth.uid()));
revoke update on public.creative_tests from authenticated;
grant update (name, status) on public.creative_tests to authenticated;

-- Criativo só pode apontar para teste/campanha do próprio usuário.
drop policy creative_assets_own on public.creative_assets;
create policy creative_assets_select on public.creative_assets for select to authenticated
  using (user_id = (select auth.uid()));
create policy creative_assets_insert on public.creative_assets for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (test_id is null or exists (select 1 from public.creative_tests t where t.id = test_id and t.user_id = (select auth.uid())))
    and (campaign_id is null or exists (select 1 from public.campaigns c where c.id = campaign_id and c.user_id = (select auth.uid())))
  );
create policy creative_assets_update on public.creative_assets for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy creative_assets_delete on public.creative_assets for delete to authenticated
  using (user_id = (select auth.uid()));
revoke update on public.creative_assets from authenticated;
grant update (title, body) on public.creative_assets to authenticated;

-- ---------- Links rastreáveis ----------
create table public.tracking_links (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Za-z0-9]{10}$'),
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  creative_asset_id uuid references public.creative_assets (id) on delete cascade,
  destination_url text not null check (destination_url ~ '^https://' and char_length(destination_url) <= 2048),
  label text check (label is null or char_length(label) <= 80),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.tracking_links (user_id, created_at desc);
create index on public.tracking_links (product_id);

alter table public.tracking_links enable row level security;
create policy tracking_links_select on public.tracking_links for select to authenticated
  using (user_id = (select auth.uid()));
create policy tracking_links_insert on public.tracking_links for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.products p where p.id = product_id and p.is_published)
    and (creative_asset_id is null or exists (
      select 1 from public.creative_assets c where c.id = creative_asset_id and c.user_id = (select auth.uid())))
  );
create policy tracking_links_update on public.tracking_links for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy tracking_links_delete on public.tracking_links for delete to authenticated
  using (user_id = (select auth.uid()));
revoke update on public.tracking_links from authenticated;
grant update (label, is_active) on public.tracking_links to authenticated;

alter table public.analytics_events
  add column tracking_link_id uuid references public.tracking_links (id) on delete set null,
  add constraint analytics_events_value_max check (value_cents is null or value_cents <= 100000000),
  add constraint analytics_events_qty_max check (quantity <= 100000);
create index on public.analytics_events (tracking_link_id);
create index on public.analytics_events (creative_asset_id);
create index on public.analytics_events (product_id, occurred_at desc);

-- Eventos manuais (vendas): só apontam para coisas do próprio usuário ou produto publicado.
drop policy events_insert on public.analytics_events;
create policy events_insert on public.analytics_events for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and source = 'manual'
    and tracking_link_id is null
    and occurred_at <= now() + interval '1 day'
    and occurred_at >= now() - interval '400 days'
    and (product_id is null or exists (select 1 from public.products p where p.id = product_id and p.is_published))
    and (campaign_id is null or exists (select 1 from public.campaigns c where c.id = campaign_id and c.user_id = (select auth.uid())))
    and (creative_asset_id is null or exists (
      select 1 from public.creative_assets c where c.id = creative_asset_id and c.user_id = (select auth.uid())))
  );

-- Clique: chamado pela rota pública /r/<código>. Devolve o destino ou null.
-- p_count = false só resolve o destino (robôs de pré-visualização, repetição do mesmo visitante).
-- Limite: no máximo 120 cliques contados por link por minuto (o redirecionamento continua).
create or replace function public.record_link_click(p_code text, p_count boolean default true)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_link public.tracking_links%rowtype;
  v_recent integer;
begin
  if p_code is null or p_code !~ '^[A-Za-z0-9]{10}$' then return null; end if;

  select l.* into v_link from public.tracking_links l
    join public.products p on p.id = l.product_id
   where l.code = p_code and l.is_active and p.is_published;
  if not found then return null; end if;

  if coalesce(p_count, true) then
    select count(*) into v_recent from public.analytics_events
     where tracking_link_id = v_link.id and occurred_at > now() - interval '1 minute';
  end if;
  if coalesce(p_count, true) and v_recent < 120 then
    insert into public.analytics_events (user_id, product_id, creative_asset_id, tracking_link_id, event_type, quantity, source)
      values (v_link.user_id, v_link.product_id, v_link.creative_asset_id, v_link.id, 'click', 1, 'integration');
  end if;
  return v_link.destination_url;
end $$;

-- ---------- Analytics (rodam com a permissão de quem chama: RLS vale) ----------
create or replace function public.analytics_daily(p_days integer)
returns table (day date, clicks bigint, conversions bigint, revenue_cents bigint)
language sql stable security invoker set search_path = '' as $$
  select (e.occurred_at at time zone 'America/Sao_Paulo')::date as day,
         coalesce(sum(e.quantity) filter (where e.event_type = 'click'), 0)::bigint,
         coalesce(sum(e.quantity) filter (where e.event_type = 'conversion'), 0)::bigint,
         coalesce(sum(e.value_cents) filter (where e.event_type = 'conversion'), 0)::bigint
    from public.analytics_events e
   where e.user_id = auth.uid()
     and e.occurred_at >= now() - make_interval(days => least(greatest(p_days, 1), 366))
   group by 1
   order by 1
$$;

create or replace function public.analytics_by_product(p_days integer)
returns table (product_id uuid, clicks bigint, conversions bigint, revenue_cents bigint)
language sql stable security invoker set search_path = '' as $$
  select e.product_id,
         coalesce(sum(e.quantity) filter (where e.event_type = 'click'), 0)::bigint,
         coalesce(sum(e.quantity) filter (where e.event_type = 'conversion'), 0)::bigint,
         coalesce(sum(e.value_cents) filter (where e.event_type = 'conversion'), 0)::bigint
    from public.analytics_events e
   where e.user_id = auth.uid()
     and e.product_id is not null
     and e.occurred_at >= now() - make_interval(days => least(greatest(p_days, 1), 366))
   group by 1
   order by 2 desc, 3 desc
   limit 50
$$;

create or replace function public.analytics_by_creative(p_test uuid)
returns table (creative_asset_id uuid, clicks bigint, conversions bigint, revenue_cents bigint)
language sql stable security invoker set search_path = '' as $$
  select c.id,
         coalesce(sum(e.quantity) filter (where e.event_type = 'click'), 0)::bigint,
         coalesce(sum(e.quantity) filter (where e.event_type = 'conversion'), 0)::bigint,
         coalesce(sum(e.value_cents) filter (where e.event_type = 'conversion'), 0)::bigint
    from public.creative_assets c
    left join public.analytics_events e on e.creative_asset_id = c.id and e.user_id = auth.uid()
   where c.test_id = p_test and c.user_id = auth.uid()
   group by c.id
$$;

create or replace function public.link_click_counts()
returns table (tracking_link_id uuid, clicks bigint, last_click timestamptz)
language sql stable security invoker set search_path = '' as $$
  select e.tracking_link_id, sum(e.quantity)::bigint, max(e.occurred_at)
    from public.analytics_events e
   where e.user_id = auth.uid() and e.tracking_link_id is not null and e.event_type = 'click'
   group by 1
$$;

-- ---------- Radar: totais da plataforma por produto publicado ----------
-- Não expõe nada por usuário: só somas por produto.
create or replace function public.radar_products(p_days integer)
returns table (product_id uuid, clicks bigint, new_favorites bigint, promoters bigint)
language plpgsql stable security definer set search_path = '' as $$
declare
  v_since timestamptz := now() - make_interval(days => least(greatest(coalesce(p_days, 7), 1), 90));
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  return query
  select p.id,
         coalesce((select sum(e.quantity) from public.analytics_events e
                    where e.product_id = p.id and e.event_type = 'click' and e.source = 'integration'
                      and e.occurred_at >= v_since), 0)::bigint,
         (select count(*) from public.favorites f where f.product_id = p.id and f.created_at >= v_since)::bigint,
         (select count(distinct l.user_id) from public.tracking_links l where l.product_id = p.id and l.is_active)::bigint
    from public.products p
   where p.is_published
   limit 500;
end $$;

-- ---------- Permissões das funções ----------
revoke execute on function public.apply_plan_allowance(uuid, integer, text, text) from public, anon, authenticated;
grant execute on function public.apply_plan_allowance(uuid, integer, text, text) to service_role;
revoke execute on function public.admin_adjust_credits(uuid, integer, text) from public, anon;
grant execute on function public.admin_adjust_credits(uuid, integer, text) to authenticated;
revoke execute on function public.record_link_click(text, boolean) from public;
grant execute on function public.record_link_click(text, boolean) to anon, authenticated;
revoke execute on function public.analytics_daily(integer), public.analytics_by_product(integer),
  public.analytics_by_creative(uuid), public.link_click_counts(), public.radar_products(integer) from public, anon;
grant execute on function public.analytics_daily(integer), public.analytics_by_product(integer),
  public.analytics_by_creative(uuid), public.link_click_counts(), public.radar_products(integer) to authenticated;

revoke all on public.creative_tests, public.tracking_links from anon;
