# Arquitetura do NEXUS

## Pastas

```
src/
  app/                 Rotas (App Router). Cada página é um Server Component por padrão.
    page.tsx           Landing page
    (auth)/            login, cadastro, recuperar-senha, redefinir-senha + actions.ts
    auth/confirm/      Rota que valida o link do e-mail (token_hash) e abre a sessão
    (app)/             Área logada com menu lateral: dashboard, marketplace, produtos/[slug],
                       favoritos, videos, projetos, configurações, admin/ (visão geral,
                       produtos, categorias, usuários, registro), studio, autopilot/[id], assinatura,
                       analytics, radar, laboratorio/[id]
    r/[code]/          Link rastreável público: conta o clique e redireciona
    api/stripe/webhook Webhook do Stripe (assinatura verificada)
    manifest.ts        Manifesto do app instalável; apple-icon.png (ícone do iPhone)
    error.tsx, global-error.tsx, (app)/error.tsx, (app)/loading.tsx  Telas de erro e carregamento
  proxy.ts             Renova a sessão e redireciona (sem login -> /login; /admin sem papel -> 404)
  components/
    ui/                Primitivos (Button, Badge, DemoBadge, Container, Logo, Field, Alert, SubmitButton)
    app/               Sidebar, PageHeader, EmptyState, ConfirmButton, ErrorPanel, InstallApp,
                       ServiceWorkerRegister
    analytics/         Gráfico diário (barras, dica ao passar o mouse, tabela)
    catalog/           ProductCard, FavoriteButton, CopyButton, VideoCard, Pager
    ai/                Aviso de IA não configurada, uso do dia, resultado do Studio
    layout/            Navbar, Footer, ComingSoon (404)
    landing/           Seções da landing
  config/
    site.ts            Nome, textos e mapa de rotas (ROUTES)
    plans.ts           Planos PRO/PLUS — fonte única de preços e limites
    ai.ts              Tipos de texto, tons, canais, objetivos e limite diário da IA
    app-nav.ts         Itens do menu lateral e fase de cada área
  lib/
    env.server.ts      Variáveis de ambiente do servidor (zod). Nunca importar no client.
    demo-data.ts       Dados demonstrativos (sempre exibidos com <DemoBadge />)
    utils.ts           cn(), formatBRL(), formatDate(), isUuid(), formatDuration()
    money.ts, slug.ts  Reais <-> centavos; slug de URL
    supabase/          Clientes do Supabase (servidor e proxy). Sem chave secreta.
    auth/dal.ts        getCurrentUser, requireUser, requireAdmin: TODA checagem passa aqui
    auth/paths.ts      Rotas protegidas e safeNextPath (bloqueia redirecionamento externo)
    data/              Leituras da conta e do admin (sempre com a sessão do usuário)
    validation/        Schemas zod dos formulários
    ai/                Cliente da IA (só servidor), prompts, formatos de saída e cota
    billing/           Stripe (só servidor), webhook, mapa de status e acesso por plano
    supabase/admin.ts  Cliente com chave de serviço: SÓ no webhook do Stripe
    tracking.ts, analytics.ts, lab.ts  Regras puras (código do link, robôs, períodos, líder)
    db-errors.ts       Reconhece o erro de limite por conta (quota_exceeded)
public/                sw.js (service worker), offline.html, icons/ (192, 512, maskable)
supabase/migrations/   SQL do banco (tabelas, RLS, funções de créditos, admin e catálogo)
supabase/seed/         Produtos de demonstração (opcional, is_demo = true)
tests/db/              Testes das regras do banco em PGlite (security.test.ts = auditoria)
tests/unit/            Testes de validação e rotas
```

## Design system

Tokens em `src/app/globals.css` (`@theme`): `bg #080808`, `brand #FF6038`, superfícies
`surface/surface-2/surface-3`, bordas `line/line-strong`, texto `ink/ink-soft/muted`,
sombras `shadow-glow`, animações `animate-float/fade-up/pulse-soft`.
Classes de componente: `.card`, `.card-glow`, `.text-gradient`, `.bg-grid`.
Fontes: Plus Jakarta Sans (texto) e Instrument Serif itálico (destaques).

## Regras

1. Dado demonstrativo sempre com o selo `DemoBadge`. Nada fictício apresentado como real.
2. Sem botões mortos: todo link aponta para seção ou rota real.
3. Segredos só no servidor (`env.server.ts`). `NEXT_PUBLIC_*` nunca contém chave secreta.
4. Permissões (admin, plano, créditos) validadas no servidor, nunca no frontend.
5. Valores monetários em centavos (inteiros).
6. Cabeçalhos de segurança em `next.config.ts`.

## Fases

| Fase | Escopo | Estado |
|------|--------|--------|
| 1 | Projeto, design system, landing, responsividade | Concluída |
| 2 | Supabase Auth (cadastro, login, logout, recuperação), banco + RLS, dashboard com menu lateral, admin com papéis | Concluída |
| 3 | Marketplace, categorias, filtros, pesquisa, página do produto, favoritos, biblioteca de vídeos | Concluída |
| 4 | IA no cadastro de produtos, Studio IA e Autopilot (`AI_PROVIDER`), histórico de campanhas e limite diário | Concluída |
| 5 | Assinaturas Stripe (checkout, portal, webhook), vídeos do plano, links rastreáveis, Analytics (7/30/90 dias), Radar, Laboratório | Concluída |
| 6 | Auditoria de segurança (limites por conta, privilégios, teste automático), app instalável (PWA), telas de erro e carregamento, guia de publicação | Concluída |
| 7 | Vídeo de IA com créditos (fal.ai), Ollama, teste grátis de 7 dias, 2 etapas (obrigatória para admin), limite de tentativas, registro de segurança, exclusão de conta | Concluída |

## Segurança (camadas)

1. **Banco (definitivo):** RLS em todas as tabelas. Usuário só lê/escreve as próprias linhas.
   Papel, saldo, assinaturas, pagamentos e logs não são graváveis pelo cliente. Funções
   `admin_*` checam `is_admin()` por dentro. `grant_credits` só roda com a chave de serviço.
2. **Servidor:** Server Actions validam com zod e chamam `requireUser`/`requireAdmin`;
   `user_id` sempre vem da sessão, nunca do formulário.
3. **Proxy:** redireciona quem não está logado e devolve 404 em `/admin` para quem não é admin.
4. **Navegador:** CSP, HSTS (produção), `frame-ancestors 'none'`, COOP, nosniff,
   Referrer-Policy e Permissions-Policy em `next.config.ts`.
5. **IA:** chave só no servidor; cota no banco; o que vem do produto e do usuário entra no
   prompt como dado, não como instrução; saída validada por schema e cortada antes de salvar;
   a IA não publica nada.
6. **Pagamentos:** preço e plano vêm do servidor (`.env`), nunca do formulário; o webhook
   verifica a assinatura do Stripe, ignora eventos repetidos (`stripe_events`) e relê a
   assinatura no Stripe antes de gravar; vídeos do plano por fatura com chave única.
7. **Links rastreáveis:** destino fixo (o usuário não troca depois de criado), só https, só
   produto publicado; clique sem IP nem dados do visitante; até 120 cliques/min por link.
8. **Limites e privilégios (Fase 6):** gatilhos `quota_*` limitam linhas por conta (com trava
   por usuário); o cliente não tem TRUNCATE/TRIGGER/REFERENCES nem UPDATE em `ai_usage`;
   campanha só aponta para projeto do próprio usuário. `tests/db/security.test.ts` confere RLS,
   privilégios, funções `security definer` e limites a cada `npm test`.
9. **Celular:** o service worker (`public/sw.js`) guarda só arquivos públicos do build e a página
   offline; páginas logadas, API, `/r` e Stripe vão sempre à rede.
10. **Contas:** mensagens de erro genéricas (não revela se o e-mail existe), senha 8–72 com
   letra e número, troca de senha pede a senha atual, links de e-mail só para caminhos internos.
11. **Sessão e tentativas (Fase 7):** cookies HttpOnly, Secure (produção) e SameSite=Lax;
   `hit_rate_limit` no banco (chave = hash de IP/e-mail/usuário, nunca o valor) com reserva em
   memória; `security_events` registra login, falhas, bloqueios, senha, 2 etapas e exclusão.
12. **Admin com 2 etapas:** `is_admin()` exige `aal2` no JWT, então mesmo uma chamada direta à
   API do Supabase com sessão sem código não lê nem grava como admin. O proxy manda para
   `/verificar` quem tem 2 etapas ativas e ainda não digitou o código.
13. **Vídeo de IA:** crédito descontado no banco antes de chamar o fal.ai; devolução única
   (`video_refund:id`) em falha ou após 30 min; só imagens https públicas (sem IP, porta ou
   endereço interno), redirecionamentos revalidados, download até 200 MB, bucket privado e link
   assinado de 1 h. O cliente não vê as colunas internas do provedor.
14. **CSP:** `script-src` mantém `'unsafe-inline'` porque o Next precisa dele sem nonce; usar
   nonce obrigaria todas as páginas a serem dinâmicas. O risco é coberto por React (escapa o
   HTML), nenhum `dangerouslySetInnerHTML` com dado do usuário e `frame-ancestors 'none'`.

## Banco de dados

Migrações (rodar nesta ordem): `20261214000000_schema.sql`, `…010000_catalog.sql`,
`…020000_ai.sql`, `…030000_billing_analytics.sql`, `…040000_hardening.sql`,
`…050000_video_ai.sql`, `…060000_security.sql`, `…070000_viral_showcase.sql`.
Tabelas: profiles, user_roles, plans, subscriptions, payments, categories, products, videos,
promo_materials, affiliate_links, favorites, projects, campaigns, creative_assets,
analytics_events, credits, credit_transactions, admin_logs.
Cadastro: gatilho cria perfil, papel `user` e carteira com 0 créditos. Metadados enviados pelo
cliente nunca definem papel.
Créditos: `consume_credits` trava a carteira com `SELECT … FOR UPDATE`, usa chave de
idempotência por operação e recusa saldo insuficiente (nunca negativo, nunca duplicado).
Catálogo (`20261214010000_catalog.sql`): usuário só vê produtos publicados; só admin grava
produtos, categorias, vídeos e materiais; favoritar e salvar link só em produto publicado e só
para si; contador de favoritos mantido por gatilho; toda mudança no catálogo vai para
`admin_logs`. Links de imagem, vídeo e arquivo só aceitam https.
IA (`20261214020000_ai.sql`): `ai_take_quota` (security definer) conta e registra cada uso
com trava por usuário; o cliente não grava nem apaga `ai_usage`. Histórico (`ai_generations`)
e campanhas só do próprio usuário, com limite de tamanho. Geração para produto só admin.
Fase 5 (`20261214030000_billing_analytics.sql`): `billing_customers`, `stripe_events` e
`credit_allowance_log` sem acesso do cliente; `apply_plan_allowance` (só chave de serviço)
completa o saldo até o limite do plano, uma vez por fatura; `admin_adjust_credits` (admin,
nunca negativo, vai para `admin_logs`); `creative_tests` e `tracking_links` só do dono;
`record_link_click` (anon) devolve o destino e conta o clique; `analytics_daily`,
`analytics_by_product`, `analytics_by_creative` e `link_click_counts` leem só dados do
próprio usuário; `radar_products` devolve só totais por produto. Eventos manuais (vendas)
só pelo próprio usuário, com data até 400 dias atrás.
Fase 6 (`20261214040000_hardening.sql`): limites por conta (`enforce_user_quota`, só gatilho),
revogação de TRUNCATE/TRIGGER/REFERENCES (também nos privilégios padrão) e políticas de
campanhas separadas por operação.
Fase 7 (`…050000_video_ai.sql`): `video_generations` (cliente lê só as próprias, sem colunas do
provedor); `start_video_generation` desconta 1 crédito (máx. 3 em andamento, 50/dia);
`mark_video_submitted`, `complete_video_generation` e `fail_video_generation` só com a chave de
serviço. (`…060000_security.sql`): `is_admin()` com `aal2`, `has_admin_role()`,
`security_events`, `auth_rate_limits`, `hit_rate_limit` e `record_security_event` (só serviço) e
`verify_current_password` (limitada a 5 por 15 min).
Vitrine viral (`…070000_viral_showcase.sql`): `viral_videos` (usuário lê só publicados; grava só
admin com 2 etapas; mudanças em `admin_logs`); `viral_video_clicks` sem acesso do cliente;
`record_viral_click` conta 1 clique por pessoa por dia e devolve o link da loja;
`viral_ranking` devolve só totais por vídeo. O vídeo aparece pelo player oficial do TikTok
(`frame-src https://www.tiktok.com` na CSP), carregado só quando a pessoa clica em Assistir.
Nova migração: repetir os `revoke … from anon` (o Supabase concede privilégios padrão a anon).
