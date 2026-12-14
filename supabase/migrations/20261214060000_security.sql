-- Segurança (checklist do Jean):
--  * admin só vale com verificação em duas etapas (sessão aal2);
--  * registro de eventos de segurança (login, troca de senha, 2 etapas, saída);
--  * limite de tentativas no login/cadastro/recuperação feito pelo próprio NEXUS
--    (o limite do Supabase é por IP, e todas as chamadas saem do IP do servidor).

-- ---------- Admin exige 2 etapas ----------
-- O papel continua em user_roles; o PODER de admin só vale numa sessão verificada (aal2).
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles r where r.user_id = auth.uid() and r.role = 'admin')
     and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2';
$$;

-- Só para a tela decidir para onde mandar quem tem papel de admin mas ainda não verificou.
-- Não libera nada: todos os dados de admin continuam presos a is_admin().
create or replace function public.has_admin_role()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles r where r.user_id = auth.uid() and r.role = 'admin');
$$;
revoke execute on function public.has_admin_role() from public, anon;
grant execute on function public.has_admin_role() to authenticated;

-- ---------- Registro de eventos de segurança ----------
create table public.security_events (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete set null,
  event text not null check (event in (
    'login.success', 'login.failure', 'login.blocked', 'logout', 'signup',
    'password.reset_requested', 'password.reset', 'password.change', 'password.change_failed',
    'mfa.enrolled', 'mfa.disabled', 'mfa.verified', 'mfa.failure', 'account.deleted'
  )),
  ip text check (ip is null or char_length(ip) <= 64),
  user_agent text check (user_agent is null or char_length(user_agent) <= 300),
  created_at timestamptz not null default now()
);
create index on public.security_events (user_id, created_at desc);
create index on public.security_events (created_at desc);
alter table public.security_events enable row level security;

-- Cada pessoa vê a própria atividade; admin (verificado) vê tudo. Ninguém grava ou apaga pelo app.
create policy security_events_select on public.security_events for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
revoke all on public.security_events from anon, authenticated;
grant select on public.security_events to authenticated;

create or replace function public.record_security_event(p_user uuid, p_event text, p_ip text, p_user_agent text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.security_events (user_id, event, ip, user_agent)
    values (p_user, p_event, left(p_ip, 64), left(p_user_agent, 300));
end $$;

-- ---------- Limite de tentativas (chaves já chegam com hash, sem e-mail ou IP em texto) ----------
create table public.auth_rate_limits (
  key text primary key check (key ~ '^[a-z_]+:[0-9a-f]{32,64}$'),
  window_start timestamptz not null default now(),
  hits integer not null default 0 check (hits >= 0)
);
alter table public.auth_rate_limits enable row level security;
revoke all on public.auth_rate_limits from anon, authenticated;

-- Conta uma tentativa e diz se ainda está dentro do limite.
create or replace function public.hit_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_hits integer;
begin
  if p_limit < 1 or p_window_seconds < 1 then raise exception 'invalid_limit' using errcode = '22023'; end if;
  insert into public.auth_rate_limits as r (key, window_start, hits) values (p_key, now(), 1)
  on conflict (key) do update
    set hits = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.hits + 1 end,
        window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning hits into v_hits;
  -- Limpeza ocasional das janelas antigas.
  if random() < 0.02 then
    delete from public.auth_rate_limits where window_start < now() - interval '1 day';
  end if;
  return v_hits <= p_limit;
end $$;

revoke execute on function public.record_security_event(uuid, text, text, text) from public, anon, authenticated;
revoke execute on function public.hit_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.record_security_event(uuid, text, text, text) to service_role;
grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;

-- ---------- Conferir a senha atual (troca de senha) sem trocar a sessão ----------
-- Entrar de novo com a senha derrubaria a sessão verificada em 2 etapas; aqui só conferimos.
-- Máximo de 5 tentativas a cada 15 minutos por pessoa.
create or replace function public.verify_current_password(p_password text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_hash text;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if p_password is null or char_length(p_password) > 72 then return false; end if;
  if not public.hit_rate_limit('pwcheck:' || replace(v_uid::text, '-', ''), 5, 900) then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  select encrypted_password into v_hash from auth.users where id = v_uid;
  if v_hash is null or v_hash = '' then return false; end if;
  return extensions.crypt(p_password, v_hash) = v_hash;
end $$;
revoke execute on function public.verify_current_password(text) from public, anon;
grant execute on function public.verify_current_password(text) to authenticated;
