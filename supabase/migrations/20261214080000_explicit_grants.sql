-- Permissões explícitas para a API do Supabase.
-- Desde 30/05/2026 os projetos novos do Supabase (e todos a partir de 30/10/2026) não liberam
-- mais as tabelas novas do schema public para anon, authenticated e service_role.
-- Sem isso, o painel não lê o perfil ("Sem nome"), a vitrine e o catálogo falham e as funções
-- do servidor (limite de tentativas, registro de segurança, webhook) ficam sem acesso.
-- Este arquivo repete o acesso que o Supabase dava antes e reaplica todas as restrições.
-- O RLS continua decidindo QUAIS linhas cada usuário vê. Pode rodar mais de uma vez.

grant usage on schema public to anon, authenticated, service_role;

-- 1) Servidor (chave secreta): acesso total às tabelas; o código sempre filtra.
-- 2) Usuário logado: ler e gravar, limitado pelas políticas de RLS e pelas restrições abaixo.
do $$
declare t record;
begin
  for t in
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind in ('r', 'p')
  loop
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t.relname);
  end loop;
end $$;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- 3) Visitante sem login: só planos e categorias (o resto passa por funções próprias).
revoke all on all tables in schema public from anon;
grant select on public.plans, public.categories to anon;

-- 4) Restrições do usuário logado (as mesmas das migrations anteriores).
revoke insert, update, delete on public.profiles from authenticated;
grant update (full_name, avatar_url) on public.profiles to authenticated;
revoke insert, update, delete on public.user_roles from authenticated;
revoke insert, update, delete on public.subscriptions from authenticated;
revoke insert, update, delete on public.payments from authenticated;
revoke update on public.analytics_events from authenticated;
revoke insert, update, delete on public.credits from authenticated;
revoke insert, update, delete on public.credit_transactions from authenticated;
revoke insert, update, delete on public.admin_logs from authenticated;
revoke update on public.favorites from authenticated;
revoke update on public.affiliate_links from authenticated;
grant update (url) on public.affiliate_links to authenticated;
revoke update on public.ai_generations from authenticated;
revoke update on public.ai_usage from authenticated;
revoke all on public.billing_customers, public.stripe_events, public.credit_allowance_log from authenticated;
revoke update on public.creative_tests from authenticated;
grant update (name, status) on public.creative_tests to authenticated;
revoke update on public.creative_assets from authenticated;
grant update (title, body) on public.creative_assets to authenticated;
revoke update on public.tracking_links from authenticated;
grant update (label, is_active) on public.tracking_links to authenticated;
revoke all on public.video_generations from authenticated;
grant select (id, user_id, product_id, prompt, image_url, duration_seconds, status, video_path, error_message, created_at, updated_at, finished_at)
  on public.video_generations to authenticated;
revoke all on public.security_events from authenticated;
grant select on public.security_events to authenticated;
revoke all on public.auth_rate_limits from authenticated;
revoke all on public.viral_video_clicks from authenticated;

-- Avisa a API para recarregar as permissões na hora.
notify pgrst, 'reload schema';
