# Publicar o NEXUS

Guia para colocar o NEXUS no ar com **Vercel** (site), **Supabase** (contas e banco) e
**Stripe** (assinaturas). Comece sempre com o Stripe em **modo de teste**.

> Chaves secretas vão só nas variáveis de ambiente da Vercel e no `.env.local` do seu computador.
> Nunca em código, em print, em e-mail ou em mensagem.

## 1. Supabase

1. Crie um projeto em supabase.com (região São Paulo, se disponível).
2. **SQL Editor**: rode as migrações de `supabase/migrations/` nesta ordem, cada arquivo inteiro:
   1. `20261214000000_schema.sql`
   2. `20261214010000_catalog.sql`
   3. `20261214020000_ai.sql`
   4. `20261214030000_billing_analytics.sql`
   5. `20261214040000_hardening.sql`
3. (Opcional) `supabase/seed/` cria produtos de demonstração marcados como demonstração.
4. **Authentication > URL Configuration**:
   - *Site URL*: `https://SEU_DOMINIO`
   - *Redirect URLs*: `https://SEU_DOMINIO/auth/confirm`
5. **Authentication > Email Templates**: ajuste os links como descrito no README (Fase 2), usando
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=...`.
6. **Authentication > Providers > Email**: deixe "Confirm email" ligado.
7. Primeiro admin: depois de criar sua conta no site, rode no SQL Editor
   `update public.user_roles set role = 'admin' where user_id = (select id from auth.users where email = 'SEU_EMAIL');`
8. **Project Settings > API**: copie a URL, a chave `anon` e a chave `service_role`.

## 2. Vercel

1. Envie o projeto para um repositório **privado** no GitHub (o `.gitignore` já exclui `.env.local`).
2. Em vercel.com, **Add New > Project**, importe o repositório. Framework: Next.js (detectado).
3. Em **Settings > Environment Variables** (ambiente *Production*), cadastre:

| Variável | De onde vem | Secreta? |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | `https://SEU_DOMINIO` | não |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase > API | não |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase > API (anon) | não |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase > API (service_role) | **sim** |
| `AI_PROVIDER` | `anthropic` | não |
| `AI_API_KEY` | console.anthropic.com | **sim** |
| `AI_MODEL` | ID do modelo na documentação da Anthropic | não |
| `STRIPE_SECRET_KEY` | Stripe > Chaves de API | **sim** |
| `STRIPE_WEBHOOK_SECRET` | Stripe > Webhooks (passo 3) | **sim** |
| `STRIPE_PRICE_PRO` / `STRIPE_PRICE_PLUS` | IDs dos preços (passo 3) | não |

4. **Deploy**. Depois, em **Settings > Domains**, ligue seu domínio (a Vercel cria o https sozinha).
5. Se mudar alguma variável, faça **Redeploy** para valer.

## 3. Stripe

1. Crie os produtos com preço **recorrente mensal em BRL**: PRO R$ 29 e PLUS R$ 49,99.
2. **Developers > Webhooks > Add endpoint**: `https://SEU_DOMINIO/api/stripe/webhook`, com os
   eventos `checkout.session.completed`, `customer.subscription.created`,
   `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`,
   `invoice.payment_failed`. Copie o segredo `whsec_...` para a Vercel.
3. **Settings > Billing > Customer portal**: ative troca de plano, cartão e cancelamento.
4. Teste com o cartão de teste do Stripe `4242 4242 4242 4242` (qualquer data futura e CVC).
   Confira em Assinatura que o plano ficou ativo e o saldo de vídeos foi para 10 (PRO) ou 35 (PLUS).
5. Só quando tudo funcionar em teste: repita os passos com as chaves de **produção** (`sk_live_`)
   e um novo webhook de produção.

## 4. Conferir depois de publicar

- [ ] `https://SEU_DOMINIO` abre e mostra o cadeado (https).
- [ ] Criar conta → e-mail chega → link confirma e abre o painel.
- [ ] Recuperar senha funciona.
- [ ] `/dashboard` sem login leva para `/login`; `/admin` com conta comum dá 404.
- [ ] Admin cadastra um produto; ele aparece no marketplace para outra conta.
- [ ] Studio IA gera texto (com `AI_*` preenchidas).
- [ ] Checkout de teste do Stripe ativa o plano; o portal abre.
- [ ] Link rastreável `/r/CODIGO` conta o clique e leva ao link de afiliado.
- [ ] No celular: Android "Instalar app" / iPhone "Adicionar à Tela de Início".

## 5. Checklist de segurança

- [ ] Nenhuma chave secreta começa com `NEXT_PUBLIC_`.
- [ ] `.env.local` nunca foi para o GitHub (`git log -p | grep -i service_role` não acha nada).
- [ ] As 8 migrações rodaram, na ordem do nome (as três últimas: `…050000_video_ai.sql`,
      `…060000_security.sql` e `…070000_viral_showcase.sql`).
- [ ] Bucket `ai-videos` existe e é **privado** (Storage). Se não foi criado pela migração: crie
      privado, limite 200 MB, tipo `video/mp4`.
- [ ] Authentication > Multi-Factor: TOTP ligado. Todo admin ativou a verificação em duas etapas
      em Configurações (sem isso, o painel admin não abre).
- [ ] Ollama (se usar): porta 11434 **nunca** aberta na internet; só rede privada ou proxy HTTPS
      com token (`OLLAMA_API_KEY`).
- [ ] Novas variáveis na Vercel, se usar: `AI_PROVIDER`, `OLLAMA_URL`, `OLLAMA_API_KEY`,
      `VIDEO_PROVIDER`, `VIDEO_API_KEY`, `VIDEO_MODEL` (todas só no servidor).
- [ ] Backups: o plano grátis do Supabase não guarda backup diário. Para produção, use o plano
      Pro (backup diário) ou ative o PITR, e teste uma restauração num projeto separado pelo menos
      uma vez. Guarde também uma cópia das migrações (já ficam neste repositório).
- [ ] Admin > Segurança mostra os logins; confira de vez em quando tentativas bloqueadas.
- [ ] Supabase > **Advisors > Security** sem alertas de RLS.
- [ ] Repositório privado; acesso à Vercel, ao Supabase e ao Stripe com verificação em duas etapas.
- [ ] `npm test` passa (inclui `tests/db/security.test.ts`, que confere RLS e privilégios).
- [ ] `npm audit --omit=dev` sem vulnerabilidades.
- [ ] Webhook do Stripe responde 400 para requisição sem assinatura (teste com `curl -X POST`).
- [ ] Se uma chave vazar: gere outra no painel (Supabase, Anthropic ou Stripe), troque na Vercel
      e faça Redeploy.

## Atualizar o site

Novas versões: envie para o GitHub e a Vercel publica sozinha. Se houver migração nova em
`supabase/migrations/`, rode no SQL Editor **antes** de publicar o código.
