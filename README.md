# NEXUS

Plataforma SaaS para afiliados: catálogo de produtos, Studio IA, Autopilot de campanhas, Analytics, créditos e assinaturas.

> **Tudo para transformar conteúdo em oportunidades de venda.**

## Stack

- Next.js 16 (App Router, Server Components) + TypeScript
- Tailwind CSS 4 (design system em `src/app/globals.css`)
- lucide-react (ícones), zod (validação)
- Supabase (Auth + Postgres com RLS)
- Testes: vitest + PGlite (Postgres em WASM) para as regras do banco
- IA: Claude (Anthropic) pelo servidor; pagamentos: Stripe (checkout, portal, webhook)
- App instalável no celular (PWA)

## Rodando

```bash
npm install
cp .env.example .env.local   # preencha com as chaves do Supabase
npm run dev                  # http://localhost:3000
```

Outros comandos: `npm run build`, `npm start`, `npm run lint`, `npm run typecheck`, `npm test`,
`npm run build:preview` (gera versão estática em `.next-preview/`, só para prévia).

## Configurar o Supabase (Fase 2)

1. Crie um projeto em supabase.com.
2. Em **SQL Editor**, rode o arquivo `supabase/migrations/20261214000000_schema.sql` inteiro.
   (Ou, com a CLI: `supabase db push`.)
3. Em **Project Settings > API**, copie a URL e a chave `anon` para o `.env.local`:
   `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`. A chave `service_role`
   vai só em `SUPABASE_SERVICE_ROLE_KEY`, nunca com prefixo `NEXT_PUBLIC_`.
4. Defina `NEXT_PUBLIC_SITE_URL` (ex.: `http://localhost:3000` em dev, o domínio real em produção).
5. Em **Authentication > URL Configuration**, coloque o mesmo endereço em *Site URL* e
   adicione `<SITE_URL>/auth/confirm` em *Redirect URLs*.
6. Em **Authentication > Email Templates**, troque o link dos modelos para o formato com `token_hash`:
   - Confirmar cadastro: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/dashboard`
   - Redefinir senha: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/redefinir-senha`
7. Primeiro administrador: crie sua conta pelo site e rode no SQL Editor
   `update public.user_roles set role = 'admin' where user_id = (select id from auth.users where email = 'SEU_EMAIL');`
   Depois disso, novos admins são definidos pelo painel `/admin/usuarios`.
8. Rode `npm run build` de novo após mudar variáveis `NEXT_PUBLIC_*` (elas entram no build).

## Catálogo (Fase 3)

1. No **SQL Editor**, rode também `supabase/migrations/20261214010000_catalog.sql` (depois do schema).
2. Opcional, para ver o marketplace preenchido: rode `supabase/seed/produtos-demo.sql`.
   São 6 produtos marcados como **Demonstração** no site. Para apagar:
   `delete from public.products where is_demo;`
3. Cadastre produtos reais em `/admin/produtos` (precisa ser admin). Imagens, vídeos e materiais
   entram como **links https** (CDN, Drive público, YouTube etc.). Upload direto de arquivos
   ainda não existe.

## IA (Fase 4)

1. No **SQL Editor**, rode `supabase/migrations/20261214020000_ai.sql` (depois das anteriores).
2. Crie uma chave em console.anthropic.com e coloque no `.env.local`:
   `AI_PROVIDER=anthropic`, `AI_API_KEY=...` e `AI_MODEL=` com o ID de modelo copiado da
   documentação da Anthropic. Reinicie o servidor.
3. Sem chave, o Studio, o Autopilot e o botão "Gerar com IA" aparecem desativados com aviso.

**Ollama (grátis, no seu servidor):** em vez da Anthropic, use `AI_PROVIDER=ollama`,
`OLLAMA_URL=` (endereço do servidor Ollama) e `AI_MODEL=` com o nome de um modelo baixado
(`ollama pull ...`). A qualidade depende do modelo e do computador. Importante: a Ollama não tem
senha; nunca deixe a porta 11434 aberta na internet. Rode na mesma rede privada do NEXUS ou atrás
de um proxy HTTPS com token (coloque o token em `OLLAMA_API_KEY`). A Vercel não alcança um
computador de casa sem um túnel/proxy desses.

Onde a IA está:
- **Admin > Produtos > Gerar com IA:** escreve nome e descrição a partir do que você já preencheu.
- **Studio IA:** legendas, roteiros de vídeo curto, anúncios e mensagens de WhatsApp.
- **Autopilot:** plano de campanha por dia e canal, salvo em "Minhas campanhas".

Limite: 30 gerações por 24 h por usuário (admin 200), contado no banco. O NEXUS **não publica**
nada sozinho: os textos são copiados e postados por você.

Segredos ficam só no `.env.local` (ignorado pelo git). Nunca cole chaves em chat, issue ou commit.

## Pagamentos e Analytics (Fase 5)

1. No **SQL Editor**, rode `supabase/migrations/20261214030000_billing_analytics.sql` (depois das anteriores).
2. No Stripe (comece em **modo de teste**, chaves `sk_test_...`):
   - Crie dois produtos com preço **recorrente mensal em BRL**: PRO R$ 29 e PLUS R$ 49,99.
     Copie os IDs dos preços (`price_...`).
   - Em **Developers > Webhooks**, crie o endpoint `https://SEU_SITE/api/stripe/webhook` com os
     eventos `checkout.session.completed`, `customer.subscription.created`,
     `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid` e
     `invoice.payment_failed`. Copie o segredo de assinatura (`whsec_...`).
   - Em **Settings > Billing > Customer portal**, ative o portal (troca de plano, cartão e cancelamento).
3. No `.env.local`: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_PRO`,
   `STRIPE_PRICE_PLUS`, além de `SUPABASE_SERVICE_ROLE_KEY` e `NEXT_PUBLIC_SITE_URL`. Reinicie.
   Para testar o webhook no computador: `stripe listen --forward-to localhost:3000/api/stripe/webhook`.
4. Enquanto o Stripe não estiver configurado, a tela de assinatura avisa e a IA e o Analytics
   ficam liberados para teste. Com o Stripe ativo, a IA exige plano ativo e o Analytics mostra
   7 dias sem plano, 30 no PRO e 90 no PLUS.

Como funciona:
- **Vídeos do plano:** a cada fatura paga, o saldo é completado até o limite do plano (PRO 10,
  PLUS 35). Não acumula e nunca é concedido duas vezes para a mesma fatura. O admin pode
  ajustar o saldo em Admin > Usuários (fica no registro de ações).
- **Links rastreáveis:** na página do produto, depois de salvar seu link de afiliado, crie links
  `SEU_SITE/r/CODIGO`. Cada clique é contado (sem guardar IP ou dados de quem clica) e leva ao
  seu link de afiliado. Robôs, pré-visualizações do WhatsApp/Instagram e repetições do mesmo
  navegador em 30 min não contam.
- **Vendas:** as plataformas de afiliados não avisam o NEXUS. Registre as vendas em Analytics.
- **Radar:** produtos com mais cliques, favoritos e afiliados divulgando no NEXUS (só totais).
- **Laboratório:** de 2 a 4 variações de um criativo, cada uma com seu link; mostra a líder só
  com pelo menos 30 cliques por variação.

## Vídeo de IA, teste grátis e segurança (Fase 7)

1. No **SQL Editor**, rode `supabase/migrations/20261214050000_video_ai.sql` e depois
   `supabase/migrations/20261214060000_security.sql`.
2. **Vídeo de IA** (fal.ai): crie a conta e uma chave em fal.ai, coloque `VIDEO_API_KEY`,
   `VIDEO_MODEL` (veja `.env.example`) e `SUPABASE_SERVICE_ROLE_KEY` no `.env.local` e reinicie.
   A tela **Vídeo IA** (menu Criação, ou "Gerar vídeo com IA" na página do produto) transforma a
   foto do produto num vídeo de 5 ou 10 s. Cada vídeo usa **1 do saldo do plano**; se o serviço
   falhar ou passar de 30 min, o vídeo volta para o saldo (uma única vez). Máximo de 3 vídeos ao
   mesmo tempo e 50 por dia por pessoa. O MP4 fica num bucket **privado** do Supabase (`ai-videos`)
   e a pessoa assiste/baixa por um link que vale 1 hora.
   **Custo:** o fal.ai cobra por segundo de vídeo, direto no cartão de quem tem a conta. Pelo preço
   consultado em dezembro de 2026, os 35 vídeos do PLUS custam por volta de US$ 50, mais do que a
   assinatura. Confira o preço atual no fal.ai e ajuste os limites dos planos antes de vender.
4. **Verificação em duas etapas:** no Supabase, em **Authentication > Multi-Factor**, deixe o
   **TOTP** ligado (é o padrão). Cada pessoa pode ativar em Configurações. **Administradores são
   obrigados:** o painel admin só abre (e o banco só libera os dados de admin) numa sessão que
   passou pelo código do app autenticador. Ative a sua antes de usar o admin.

O que a revisão de segurança corrigiu: cookies de sessão agora são HttpOnly e Secure; limite de
tentativas próprio no login, cadastro, recuperação de senha, troca de senha e código das 2 etapas
(por IP e por e-mail, guardados só como hash); registro de eventos de segurança (logins, senhas
erradas, bloqueios, troca de senha, 2 etapas, exclusão de conta) em Configurações e em
**Admin > Segurança**; trocar a senha encerra as outras sessões; e a pessoa pode excluir a própria
conta (com senha, e só depois de cancelar a assinatura). Detalhes em `docs/DEPLOY.md`.

## Vitrine viral (TikTok)

1. No **SQL Editor**, rode `supabase/migrations/20261214070000_viral_showcase.sql` (depois das outras).
2. Em **Admin > Vitrine viral**, cole o link completo do vídeo (`https://www.tiktok.com/@perfil/video/...`;
   link curto `vm.tiktok.com` não vale: abra no navegador e copie o completo), dê um título e, se
   quiser, ligue a um produto do NEXUS, a uma categoria e ao link do produto na loja.
3. Os usuários veem a vitrine em **Vitrine viral** (menu Principal): assistem pelo player oficial do
   TikTok, abrem a loja ("Ver na loja"), vão ao produto do NEXUS para salvar o próprio link de afiliado
   e criar link rastreável ("Pegar meu link"), ou copiam o link do vídeo. O produto também mostra os
   vídeos virais dele.
4. O ranking "Mais clicados" conta quantas pessoas clicaram em "Ver na loja" nos últimos 30 dias
   (cada pessoa conta uma vez por dia, sem guardar IP).

Limites, pelas regras do TikTok: o NEXUS não baixa nem copia vídeos e não busca visualizações ou
vendas sozinho. Esses números só viriam de uma API oficial do TikTok Shop, que precisa de aprovação
do TikTok.

## Celular, segurança e publicação (Fase 6)

1. No **SQL Editor**, rode `supabase/migrations/20261214040000_hardening.sql` (depois das anteriores).
   Ela tira privilégios que o cliente não usa, impede ligar campanha a projeto de outro usuário e
   coloca limites por conta (200 projetos, 500 campanhas, 200 testes, 500 links, 300 vendas
   manuais por dia) para ninguém lotar o banco.
2. Para publicar o site, siga `docs/DEPLOY.md` (Vercel + Supabase + Stripe, com checklist de segurança).

**Instalar no celular** (o site precisa estar publicado com https):
- **Android (Chrome):** abra o site, menu ⋮ → **Instalar app**. Também há o botão
  **Instalar o NEXUS** em Configurações quando o navegador oferece.
- **iPhone (Safari):** abra o site, botão **Compartilhar** → **Adicionar à Tela de Início**.

O app abre em tela cheia com o ícone do NEXUS. Sem internet ele mostra uma tela "Você está sem
conexão"; páginas logadas e dados nunca ficam guardados no aparelho.

Telas de erro: se uma página falhar, aparece "Algo deu errado" com **Tentar de novo** e um código
de referência; detalhes técnicos ficam só nos logs do servidor.

## Estado atual

Vitrine viral do TikTok pronta. Fase 7 concluída: vídeo de IA com créditos (fal.ai), Ollama como opção de IA de textos, teste
grátis de 7 dias, verificação em duas etapas (obrigatória para admin), limite de tentativas,
registro de segurança e exclusão de conta. Fase 6: app instalável no celular, telas de erro e carregamento, revisão de
segurança com testes automáticos do banco e guia de publicação. Fase 5: assinaturas com Stripe (checkout, portal e webhook), vídeos do plano,
links rastreáveis, Analytics, Radar e Laboratório. Fase 4: IA no cadastro de produtos, Studio IA e Autopilot com histórico e limite
diário. Fase 3: marketplace com busca, filtros e ordenação, página do produto com link de
afiliado do usuário, favoritos, biblioteca de vídeos e cadastro de produtos, categorias,
vídeos e materiais no admin. Fase 2: contas, banco com RLS, dashboard, projetos,
configurações e painel admin (usuários, papéis e registro de ações). Veja `docs/ARQUITETURA.md` para o plano das fases e as regras do projeto.
