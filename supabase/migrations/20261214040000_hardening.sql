-- Fase 6: endurecimento final.
-- 1) Cliente (anon/authenticated) nunca recebe TRUNCATE, TRIGGER ou REFERENCES.
--    TRUNCATE ignora RLS; a API do Supabase não o expõe, mas tiramos mesmo assim.
-- 2) Limites de quantidade no banco (o navegador não consegue burlar).

do $$
declare t record;
begin
  for t in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'public' and c.relkind = 'r'
  loop
    execute format('revoke truncate, trigger, references on public.%I from anon, authenticated', t.relname);
  end loop;
end $$;

-- Tabelas que o usuário nunca altera diretamente.
revoke update on public.ai_usage from authenticated;

-- Novas tabelas criadas depois desta migração também não recebem esses privilégios.
alter default privileges in schema public revoke truncate, trigger, references on tables from anon, authenticated;

-- ---------- Limites por usuário ----------
-- Argumentos: limite, janela em horas (0 = total).
create or replace function public.enforce_user_quota()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_limit integer := TG_ARGV[0]::integer;
  v_hours integer := TG_ARGV[1]::integer;
  v_count integer;
begin
  -- Só vale para pedidos de usuários (o servidor com chave de serviço e as funções internas não passam por aqui).
  if auth.uid() is null then return new; end if;
  if TG_TABLE_NAME = 'analytics_events' then
    -- Cliques das integrações não contam; só vendas registradas à mão.
    if to_jsonb(new) ->> 'source' <> 'manual' then return new; end if;
  end if;

  perform pg_advisory_xact_lock(hashtext(TG_TABLE_NAME || ':' || new.user_id::text));
  execute format(
    'select count(*) from public.%I where user_id = $1 %s %s',
    TG_TABLE_NAME,
    case when v_hours > 0 then 'and created_at > now() - make_interval(hours => $2)' else 'and $2 = $2' end,
    case when TG_TABLE_NAME = 'analytics_events' then 'and source = ''manual''' else '' end
  ) into v_count using new.user_id, v_hours;

  if v_count >= v_limit then
    raise exception 'quota_exceeded' using errcode = 'P0001', hint = TG_TABLE_NAME;
  end if;
  return new;
end $$;
revoke execute on function public.enforce_user_quota() from public, anon, authenticated;

create trigger quota_projects before insert on public.projects
  for each row execute function public.enforce_user_quota('200', '0');
create trigger quota_campaigns before insert on public.campaigns
  for each row execute function public.enforce_user_quota('500', '0');
create trigger quota_creative_tests before insert on public.creative_tests
  for each row execute function public.enforce_user_quota('200', '0');
create trigger quota_tracking_links before insert on public.tracking_links
  for each row execute function public.enforce_user_quota('500', '0');
create trigger quota_manual_events before insert on public.analytics_events
  for each row execute function public.enforce_user_quota('300', '24');

-- ---------- Campanhas: só ligam a projeto do próprio usuário ----------
drop policy campaigns_own on public.campaigns;
create policy campaigns_select_own on public.campaigns for select to authenticated
  using (user_id = (select auth.uid()));
create policy campaigns_delete_own on public.campaigns for delete to authenticated
  using (user_id = (select auth.uid()));
create policy campaigns_insert_own on public.campaigns for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (project_id is null or exists (select 1 from public.projects p where p.id = project_id and p.user_id = (select auth.uid())))
  );
create policy campaigns_update_own on public.campaigns for update to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and (project_id is null or exists (select 1 from public.projects p where p.id = project_id and p.user_id = (select auth.uid())))
  );
