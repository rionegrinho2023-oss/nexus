-- =============================================================================
-- NEXUS — schema inicial (Fase 2)
-- Regras:
--  * RLS ligado em TODAS as tabelas. Sem política = acesso negado.
--  * Usuário só enxerga as próprias linhas. Admin é checado por public.is_admin().
--  * Papel (admin/user) fica em user_roles, que o usuário NÃO consegue alterar.
--  * Assinaturas, pagamentos e créditos só mudam via funções/servidor (service role).
--  * Funções SECURITY DEFINER usam search_path vazio e nomes qualificados.
-- =============================================================================


-- ---------- Tipos ----------
create type public.app_role as enum ('user', 'admin');
create type public.subscription_status as enum ('incomplete', 'trialing', 'active', 'past_due', 'canceled');
create type public.product_type as enum ('physical', 'digital');
create type public.campaign_status as enum ('draft', 'active', 'archived');
create type public.credit_tx_kind as enum ('grant', 'purchase', 'consumption', 'refund', 'adjustment');
create type public.analytics_event_type as enum ('view', 'click', 'conversion');
create type public.data_source as enum ('manual', 'integration');
create type public.payment_status as enum ('pending', 'succeeded', 'failed', 'refunded');

-- ---------- Utilitário updated_at ----------
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- Perfis e papéis ----------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text check (char_length(full_name) <= 120),
  avatar_url text check (avatar_url is null or avatar_url ~ '^https://'),
  plan_intent text check (plan_intent in ('pro', 'plus')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role public.app_role not null default 'user',
  updated_at timestamptz not null default now()
);

-- Diz se o usuário LOGADO é admin. Sem parâmetro: ninguém consulta o papel de outra pessoa.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles r where r.user_id = auth.uid() and r.role = 'admin'
  );
$$;

-- ---------- Planos e assinaturas ----------
create table public.plans (
  id text primary key check (id ~ '^[a-z0-9_-]+$'),
  name text not null,
  price_cents integer not null check (price_cents >= 0),
  monthly_credits integer not null default 0 check (monthly_credits >= 0),
  video_generations_per_month integer not null check (video_generations_per_month >= 0),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

insert into public.plans (id, name, price_cents, monthly_credits, video_generations_per_month, sort_order) values
  ('pro', 'PRO', 6000, 0, 10, 1),
  ('plus', 'PLUS', 12900, 0, 35, 2);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_id text not null references public.plans (id),
  status public.subscription_status not null default 'incomplete',
  current_period_start timestamptz,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  provider text,
  provider_customer_id text,
  provider_subscription_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.subscriptions (user_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subscription_id uuid references public.subscriptions (id) on delete set null,
  amount_cents integer not null check (amount_cents >= 0),
  currency text not null default 'brl',
  status public.payment_status not null default 'pending',
  provider text,
  provider_payment_id text unique,
  created_at timestamptz not null default now()
);
create index on public.payments (user_id);

-- ---------- Catálogo ----------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null check (char_length(name) between 1 and 80),
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

insert into public.categories (slug, name, sort_order) values
  ('tecnologia', 'Tecnologia', 1),
  ('beleza', 'Beleza', 2),
  ('saude-e-bem-estar', 'Saúde e bem-estar', 3),
  ('casa', 'Casa', 4),
  ('moda', 'Moda', 5),
  ('educacao', 'Educação', 6),
  ('financas', 'Finanças', 7),
  ('produtos-digitais', 'Produtos digitais', 8);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories (id) on delete set null,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null check (char_length(name) between 1 and 160),
  description text,
  image_url text check (image_url is null or image_url ~ '^https://'),
  price_cents integer not null check (price_cents >= 0),
  commission_cents integer not null check (commission_cents >= 0),
  source_platform text not null,
  product_type public.product_type not null default 'physical',
  is_demo boolean not null default false,
  is_published boolean not null default false,
  popularity integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.products (category_id);

create table public.videos (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  title text not null,
  description text,
  duration_seconds integer check (duration_seconds >= 0),
  format text,
  style text,
  storage_path text,
  is_downloadable boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.videos (product_id);

create table public.promo_materials (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  title text not null,
  kind text not null,
  storage_path text,
  is_downloadable boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.promo_materials (product_id);

-- ---------- Dados do usuário ----------
create table public.affiliate_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  url text not null check (url ~ '^https://' and char_length(url) <= 2048),
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);

create table public.favorites (
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  description text check (char_length(description) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.projects (user_id, created_at desc);

create table public.campaigns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  project_id uuid references public.projects (id) on delete set null,
  product_id uuid references public.products (id) on delete set null,
  name text not null check (char_length(name) between 1 and 160),
  status public.campaign_status not null default 'draft',
  audience text,
  platform text,
  style text,
  content jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.campaigns (user_id, created_at desc);

create table public.creative_assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  campaign_id uuid references public.campaigns (id) on delete set null,
  product_id uuid references public.products (id) on delete set null,
  title text not null,
  kind text not null,
  storage_path text,
  created_at timestamptz not null default now()
);
create index on public.creative_assets (user_id);

create table public.analytics_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  campaign_id uuid references public.campaigns (id) on delete set null,
  creative_asset_id uuid references public.creative_assets (id) on delete set null,
  product_id uuid references public.products (id) on delete set null,
  event_type public.analytics_event_type not null,
  quantity integer not null default 1 check (quantity > 0),
  value_cents integer check (value_cents >= 0),
  source public.data_source not null default 'manual',
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index on public.analytics_events (user_id, occurred_at desc);

-- ---------- Créditos ----------
create table public.credits (
  user_id uuid primary key references auth.users (id) on delete cascade,
  balance integer not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);

create table public.credit_transactions (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  amount integer not null check (amount <> 0),
  kind public.credit_tx_kind not null,
  reason text not null check (char_length(reason) <= 200),
  idempotency_key text not null check (char_length(idempotency_key) between 8 and 128),
  balance_after integer not null check (balance_after >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);
create index on public.credit_transactions (user_id, created_at desc);

-- ---------- Auditoria ----------
create table public.admin_logs (
  id bigint generated always as identity primary key,
  admin_id uuid references auth.users (id) on delete set null,
  action text not null,
  target_type text,
  target_id text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ---------- Triggers updated_at ----------
create trigger trg_profiles_updated before update on public.profiles for each row execute function public.set_updated_at();
create trigger trg_roles_updated before update on public.user_roles for each row execute function public.set_updated_at();
create trigger trg_subs_updated before update on public.subscriptions for each row execute function public.set_updated_at();
create trigger trg_products_updated before update on public.products for each row execute function public.set_updated_at();
create trigger trg_projects_updated before update on public.projects for each row execute function public.set_updated_at();
create trigger trg_campaigns_updated before update on public.campaigns for each row execute function public.set_updated_at();

-- ---------- Novo usuário: perfil, papel e carteira de créditos ----------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_name text := left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 120);
  v_plan text := new.raw_user_meta_data ->> 'plan_intent';
begin
  if v_plan not in ('pro', 'plus') then v_plan := null; end if;
  insert into public.profiles (id, full_name, plan_intent) values (new.id, nullif(v_name, ''), v_plan);
  -- Papel SEMPRE 'user'. Metadados enviados pelo cliente nunca definem admin.
  insert into public.user_roles (user_id, role) values (new.id, 'user');
  insert into public.credits (user_id, balance) values (new.id, 0);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- =============================================================================
-- Funções de negócio
-- =============================================================================

-- Consome créditos do usuário logado de forma atômica e idempotente.
-- Mesma idempotency_key => devolve o resultado anterior, sem cobrar de novo.
create or replace function public.consume_credits(p_amount integer, p_reason text, p_idempotency_key text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_balance integer;
  v_existing integer;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'invalid_amount' using errcode = '22023'; end if;

  -- Trava a carteira: operações simultâneas do mesmo usuário ficam em fila.
  select balance into v_balance from public.credits where user_id = v_uid for update;
  if not found then raise exception 'wallet_not_found' using errcode = 'P0002'; end if;

  select balance_after into v_existing from public.credit_transactions
   where user_id = v_uid and idempotency_key = p_idempotency_key;
  if found then return v_existing; end if;

  if v_balance < p_amount then raise exception 'insufficient_credits' using errcode = 'P0001'; end if;

  update public.credits set balance = balance - p_amount, updated_at = now() where user_id = v_uid
    returning balance into v_balance;
  insert into public.credit_transactions (user_id, amount, kind, reason, idempotency_key, balance_after)
    values (v_uid, -p_amount, 'consumption', p_reason, p_idempotency_key, v_balance);
  return v_balance;
end $$;

-- Adiciona créditos (recarga, renovação de plano, ajuste). Só o servidor (service role) chama.
create or replace function public.grant_credits(p_user uuid, p_amount integer, p_kind public.credit_tx_kind, p_reason text, p_idempotency_key text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_balance integer;
  v_existing integer;
begin
  if p_amount is null or p_amount <= 0 then raise exception 'invalid_amount' using errcode = '22023'; end if;
  if p_kind = 'consumption' then raise exception 'invalid_kind' using errcode = '22023'; end if;

  select balance into v_balance from public.credits where user_id = p_user for update;
  if not found then raise exception 'wallet_not_found' using errcode = 'P0002'; end if;

  select balance_after into v_existing from public.credit_transactions
   where user_id = p_user and idempotency_key = p_idempotency_key;
  if found then return v_existing; end if;

  update public.credits set balance = balance + p_amount, updated_at = now() where user_id = p_user
    returning balance into v_balance;
  insert into public.credit_transactions (user_id, amount, kind, reason, idempotency_key, balance_after)
    values (p_user, p_amount, p_kind, p_reason, p_idempotency_key, v_balance);
  return v_balance;
end $$;

-- Admin: lista usuários com e-mail (que fica em auth.users).
create or replace function public.admin_list_users(p_limit integer default 50, p_offset integer default 0)
returns table (id uuid, email text, full_name text, role public.app_role, plan_id text, subscription_status public.subscription_status, credits integer, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return query
    select u.id, u.email::text, p.full_name, coalesce(r.role, 'user'::public.app_role),
           s.plan_id, s.status, coalesce(c.balance, 0), u.created_at
      from auth.users u
      left join public.profiles p on p.id = u.id
      left join public.user_roles r on r.user_id = u.id
      left join public.credits c on c.user_id = u.id
      left join lateral (
        select s2.plan_id, s2.status from public.subscriptions s2
         where s2.user_id = u.id order by s2.created_at desc limit 1
      ) s on true
     order by u.created_at desc
     limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end $$;

-- Admin: muda o papel de um usuário, registrando no log. Admin não pode rebaixar a si mesmo.
create or replace function public.admin_set_role(p_user uuid, p_role public.app_role)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_admin uuid := auth.uid();
  v_old public.app_role;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_user = v_admin then raise exception 'cannot_change_own_role' using errcode = '42501'; end if;

  select role into v_old from public.user_roles where user_id = p_user for update;
  if not found then raise exception 'user_not_found' using errcode = 'P0002'; end if;
  if v_old = p_role then return; end if;

  update public.user_roles set role = p_role where user_id = p_user;
  insert into public.admin_logs (admin_id, action, target_type, target_id, details)
    values (v_admin, 'set_role', 'user', p_user::text, jsonb_build_object('from', v_old, 'to', p_role));
end $$;

-- Admin: indicadores gerais.
create or replace function public.admin_overview()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'users', (select count(*) from auth.users),
    'admins', (select count(*) from public.user_roles where role = 'admin'),
    'active_subscriptions', (select count(*) from public.subscriptions where status in ('active', 'trialing')),
    'products', (select count(*) from public.products),
    'campaigns', (select count(*) from public.campaigns),
    'projects', (select count(*) from public.projects),
    'credits_consumed', (select coalesce(-sum(amount), 0) from public.credit_transactions where kind = 'consumption')
  );
end $$;

-- =============================================================================
-- Permissões de execução
-- =============================================================================
revoke execute on all functions in schema public from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.consume_credits(integer, text, text) to authenticated;
grant execute on function public.admin_list_users(integer, integer) to authenticated;
grant execute on function public.admin_set_role(uuid, public.app_role) to authenticated;
grant execute on function public.admin_overview() to authenticated;
revoke execute on function public.grant_credits(uuid, integer, public.credit_tx_kind, text, text) from authenticated;
grant execute on function public.grant_credits(uuid, integer, public.credit_tx_kind, text, text) to service_role;

-- =============================================================================
-- Row Level Security
-- =============================================================================
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.plans enable row level security;
alter table public.subscriptions enable row level security;
alter table public.payments enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.videos enable row level security;
alter table public.promo_materials enable row level security;
alter table public.affiliate_links enable row level security;
alter table public.favorites enable row level security;
alter table public.projects enable row level security;
alter table public.campaigns enable row level security;
alter table public.creative_assets enable row level security;
alter table public.analytics_events enable row level security;
alter table public.credits enable row level security;
alter table public.credit_transactions enable row level security;
alter table public.admin_logs enable row level security;

-- Visitantes (anon) não acessam tabelas de usuário. Só leem planos e categorias.
revoke all on all tables in schema public from anon;
grant select on public.plans, public.categories to anon;

-- Perfis: dono lê e edita só nome/avatar. Admin lê todos.
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke insert, update, delete on public.profiles from authenticated;
grant update (full_name, avatar_url) on public.profiles to authenticated;

-- Papéis: usuário vê o próprio; ninguém escreve pelo cliente (só via admin_set_role).
create policy roles_select on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
revoke insert, update, delete on public.user_roles from authenticated;

-- Planos e categorias: leitura pública; escrita só admin.
create policy plans_read on public.plans for select to anon, authenticated using (true);
create policy plans_admin on public.plans for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy categories_read on public.categories for select to anon, authenticated using (true);
create policy categories_admin on public.categories for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Assinaturas e pagamentos: dono lê; escrita só pelo servidor (webhook com service role).
create policy subs_select on public.subscriptions for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
revoke insert, update, delete on public.subscriptions from authenticated;
create policy payments_select on public.payments for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
revoke insert, update, delete on public.payments from authenticated;

-- Produtos, vídeos e materiais: usuário logado lê os publicados; admin gerencia.
create policy products_read on public.products for select to authenticated
  using (is_published or (select public.is_admin()));
create policy products_admin on public.products for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy videos_read on public.videos for select to authenticated
  using (exists (select 1 from public.products p where p.id = product_id and (p.is_published or (select public.is_admin()))));
create policy videos_admin on public.videos for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy promo_read on public.promo_materials for select to authenticated
  using (exists (select 1 from public.products p where p.id = product_id and (p.is_published or (select public.is_admin()))));
create policy promo_admin on public.promo_materials for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Dados próprios do usuário: CRUD apenas nas próprias linhas.
create policy affiliate_links_own on public.affiliate_links for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy favorites_own on public.favorites for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy projects_own on public.projects for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy campaigns_own on public.campaigns for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy campaigns_admin_read on public.campaigns for select to authenticated
  using ((select public.is_admin()));
create policy creative_assets_own on public.creative_assets for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Eventos: dono lê; só pode inserir eventos 'manual' (integrações entram pelo servidor).
create policy events_select on public.analytics_events for select to authenticated
  using (user_id = (select auth.uid()));
create policy events_insert on public.analytics_events for insert to authenticated
  with check (user_id = (select auth.uid()) and source = 'manual');
create policy events_delete on public.analytics_events for delete to authenticated
  using (user_id = (select auth.uid()) and source = 'manual');
revoke update on public.analytics_events from authenticated;

-- Créditos: leitura própria (admin lê tudo); escrita só pelas funções.
create policy credits_select on public.credits for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
revoke insert, update, delete on public.credits from authenticated;
create policy credit_tx_select on public.credit_transactions for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
revoke insert, update, delete on public.credit_transactions from authenticated;

-- Logs de admin: só admin lê; escrita só pelas funções.
create policy admin_logs_select on public.admin_logs for select to authenticated
  using ((select public.is_admin()));
revoke insert, update, delete on public.admin_logs from authenticated;
