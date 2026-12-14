-- Vídeo de IA: cada geração desconta 1 crédito do plano. Se o provedor falhar,
-- o crédito volta uma única vez. O cliente só LÊ os próprios pedidos; quem muda o
-- status é o servidor com a chave de serviço.

create table public.video_generations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  prompt text not null check (char_length(prompt) between 3 and 1000),
  image_url text not null check (image_url ~ '^https://' and char_length(image_url) <= 2000),
  duration_seconds integer not null check (duration_seconds in (5, 10)),
  status text not null default 'queued' check (status in ('queued', 'processing', 'done', 'failed')),
  -- Dados internos do provedor (o usuário não lê estas colunas).
  provider_request_id text,
  provider_status_url text check (provider_status_url is null or provider_status_url ~ '^https://'),
  provider_response_url text check (provider_response_url is null or provider_response_url ~ '^https://'),
  -- Caminho do arquivo no Storage (bucket privado ai-videos).
  video_path text check (video_path is null or video_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.mp4$'),
  error_message text check (error_message is null or char_length(error_message) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  finished_at timestamptz
);
create index on public.video_generations (user_id, created_at desc);
create index on public.video_generations (status) where status in ('queued', 'processing');

alter table public.video_generations enable row level security;
create policy video_generations_select_own on public.video_generations for select to authenticated
  using (user_id = (select auth.uid()));
-- Sem insert/update/delete pelo cliente; leitura só das colunas públicas.
revoke all on public.video_generations from anon, authenticated;
grant select (id, user_id, product_id, prompt, image_url, duration_seconds, status, video_path, error_message, created_at, updated_at, finished_at)
  on public.video_generations to authenticated;

-- ---------- Iniciar: cria o pedido e desconta 1 crédito na mesma transação ----------
create or replace function public.start_video_generation(p_product_id uuid, p_image_url text, p_prompt text, p_duration integer)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid := gen_random_uuid();
  v_prompt text := btrim(coalesce(p_prompt, ''));
  v_balance integer;
  v_pending integer;
  v_today integer;
begin
  if v_uid is null then raise exception 'not_authenticated' using errcode = '42501'; end if;
  if p_duration is null or p_duration not in (5, 10) then raise exception 'invalid_duration' using errcode = '22023'; end if;
  if char_length(v_prompt) < 3 or char_length(v_prompt) > 1000 then raise exception 'invalid_prompt' using errcode = '22023'; end if;
  if p_image_url is null or p_image_url !~ '^https://' or char_length(p_image_url) > 2000 then
    raise exception 'invalid_image' using errcode = '22023';
  end if;
  if p_product_id is not null and not exists (select 1 from public.products where id = p_product_id and is_published) then
    raise exception 'product_not_found' using errcode = 'P0002';
  end if;

  perform pg_advisory_xact_lock(hashtext('video:' || v_uid::text));
  select count(*) into v_pending from public.video_generations where user_id = v_uid and status in ('queued', 'processing');
  if v_pending >= 3 then raise exception 'too_many_pending' using errcode = 'P0001'; end if;
  select count(*) into v_today from public.video_generations where user_id = v_uid and created_at > now() - interval '24 hours';
  if v_today >= 50 then raise exception 'quota_exceeded' using errcode = 'P0001'; end if;

  select balance into v_balance from public.credits where user_id = v_uid for update;
  if not found then raise exception 'wallet_not_found' using errcode = 'P0002'; end if;
  if v_balance < 1 then raise exception 'insufficient_credits' using errcode = 'P0001'; end if;

  insert into public.video_generations (id, user_id, product_id, prompt, image_url, duration_seconds)
    values (v_id, v_uid, p_product_id, v_prompt, p_image_url, p_duration);
  update public.credits set balance = balance - 1, updated_at = now() where user_id = v_uid returning balance into v_balance;
  insert into public.credit_transactions (user_id, amount, kind, reason, idempotency_key, balance_after)
    values (v_uid, -1, 'consumption', 'Vídeo de IA', 'video:' || v_id::text, v_balance);
  return v_id;
end $$;
revoke execute on function public.start_video_generation(uuid, text, text, integer) from public, anon;
grant execute on function public.start_video_generation(uuid, text, text, integer) to authenticated;

-- ---------- Servidor (chave de serviço): enviado ao provedor ----------
create or replace function public.mark_video_submitted(p_id uuid, p_request_id text, p_status_url text, p_response_url text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.video_generations
     set status = 'processing', provider_request_id = left(p_request_id, 200),
         provider_status_url = p_status_url, provider_response_url = p_response_url, updated_at = now()
   where id = p_id and status = 'queued';
  return found;
end $$;

-- ---------- Servidor: vídeo pronto (só uma vez) ----------
create or replace function public.complete_video_generation(p_id uuid, p_path text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.video_generations
     set status = 'done', video_path = p_path, error_message = null, updated_at = now(), finished_at = now()
   where id = p_id and status in ('queued', 'processing');
  return found;
end $$;

-- ---------- Servidor: falhou -> devolve o crédito uma única vez ----------
create or replace function public.fail_video_generation(p_id uuid, p_message text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid;
  v_balance integer;
begin
  update public.video_generations
     set status = 'failed', error_message = left(coalesce(p_message, 'Falha ao gerar o vídeo.'), 300),
         updated_at = now(), finished_at = now()
   where id = p_id and status in ('queued', 'processing')
  returning user_id into v_uid;
  if not found then return false; end if;

  select balance into v_balance from public.credits where user_id = v_uid for update;
  if not exists (select 1 from public.credit_transactions where user_id = v_uid and idempotency_key = 'video_refund:' || p_id::text) then
    update public.credits set balance = balance + 1, updated_at = now() where user_id = v_uid returning balance into v_balance;
    insert into public.credit_transactions (user_id, amount, kind, reason, idempotency_key, balance_after)
      values (v_uid, 1, 'refund', 'Vídeo de IA não gerado', 'video_refund:' || p_id::text, v_balance);
  end if;
  return true;
end $$;

revoke execute on function public.mark_video_submitted(uuid, text, text, text) from public, anon, authenticated;
revoke execute on function public.complete_video_generation(uuid, text) from public, anon, authenticated;
revoke execute on function public.fail_video_generation(uuid, text) from public, anon, authenticated;
grant execute on function public.mark_video_submitted(uuid, text, text, text) to service_role;
grant execute on function public.complete_video_generation(uuid, text) to service_role;
grant execute on function public.fail_video_generation(uuid, text) to service_role;

-- ---------- Storage: bucket privado (só o servidor grava; o app entrega links temporários) ----------
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      values ('ai-videos', 'ai-videos', false, 209715200, array['video/mp4'])
      on conflict (id) do nothing;
  end if;
end $$;
