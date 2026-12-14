import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ChartColumn, Coins, CreditCard, FolderKanban, Heart, Radar, Rocket, ShoppingBag, Sparkles } from "lucide-react";
import { Alert } from "@/components/ui/form";
import { ButtonLink } from "@/components/ui";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { requireUser } from "@/lib/auth/dal";
import { getCurrentProfile, getDashboardData } from "@/lib/data/account";
import { getAnalytics } from "@/lib/data/analytics";
import { DailyChart } from "@/components/analytics/daily-chart";
import { formatBRL, formatDate, formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Dashboard" };

const STATUS_LABEL: Record<string, string> = { active: "Ativa", trialing: "Em teste", past_due: "Pagamento pendente" };

const SHORTCUTS = [
  { href: "/marketplace", label: "Marketplace", text: "Encontrar produtos", icon: ShoppingBag },
  { href: "/studio", label: "Studio IA", text: "Criar conteúdo", icon: Sparkles },
  { href: "/autopilot", label: "Autopilot", text: "Montar campanha", icon: Rocket },
  { href: "/radar", label: "Radar", text: "Ver tendências", icon: Radar },
];

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const user = await requireUser();
  const [profile, data, params, perf] = await Promise.all([getCurrentProfile(), getDashboardData(user.id), searchParams, getAnalytics(7)]);
  const firstName = profile?.full_name?.split(" ")[0];

  const kpis = [
    { label: "Vídeos disponíveis", value: data.credits.toLocaleString("pt-BR"), icon: Coins, hint: "Renovados a cada mês do plano" },
    {
      label: "Plano",
      value: data.subscription?.planName ?? "Sem plano",
      icon: CreditCard,
      hint: data.subscription
        ? `${STATUS_LABEL[data.subscription.status] ?? data.subscription.status}${data.subscription.periodEnd ? ` até ${formatDate(data.subscription.periodEnd)}` : ""}`
        : "Assine para liberar as gerações",
    },
    { label: "Projetos", value: String(data.counts.projects), icon: FolderKanban, hint: `${data.counts.campaigns} campanha(s)` },
    { label: "Favoritos", value: String(data.counts.favorites), icon: Heart, hint: "Produtos salvos" },
  ];

  return (
    <>
      <PageHeader title={firstName ? `Olá, ${firstName}` : "Seu painel"} description="Um resumo da sua conta com dados reais do seu cadastro." />

      <div className="grid gap-3">
        {params.senha === "alterada" && <Alert tone="success">Sua senha foi alterada.</Alert>}
        {data.failed && <Alert>Não foi possível carregar parte dos dados. Atualize a página em instantes.</Alert>}
      </div>

      <section aria-label="Resumo" className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map(({ label, value, icon: Icon, hint }) => (
          <div key={label} className="card p-5">
            <div className="flex items-center justify-between text-sm text-muted">
              {label}
              <Icon className="size-4 text-brand" />
            </div>
            <p className="mt-3 truncate text-2xl font-bold">{value}</p>
            <p className="mt-1 truncate text-xs text-muted">{hint}</p>
          </div>
        ))}
      </section>

      {!data.subscription && (
        <div className="card mt-4 flex flex-col items-start justify-between gap-4 border-brand/30 bg-brand/5 p-5 sm:flex-row sm:items-center">
          <div>
            <p className="font-semibold">Você ainda não tem um plano ativo.</p>
            <p className="text-sm text-muted">Os planos PRO e PLUS liberam gerações de vídeo e créditos mensais.</p>
          </div>
          <ButtonLink href="/assinatura" size="sm">
            Ver planos <ArrowRight className="size-4" />
          </ButtonLink>
        </div>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="card p-5 lg:col-span-2" aria-labelledby="desempenho">
          <div className="flex items-center justify-between">
            <h2 id="desempenho" className="font-semibold">
              Desempenho nos últimos 7 dias
            </h2>
            <Link href="/analytics" className="text-sm text-brand-300 hover:text-brand">
              Abrir Analytics
            </Link>
          </div>
          <div className="mt-4">
            {perf && (perf.totals.clicks > 0 || perf.totals.conversions > 0) ? (
              <>
                <p className="mb-4 text-sm text-ink-soft">
                  <strong className="text-ink">{perf.totals.clicks.toLocaleString("pt-BR")}</strong> cliques ·{" "}
                  <strong className="text-ink">{perf.totals.conversions.toLocaleString("pt-BR")}</strong> vendas ·{" "}
                  <strong className="text-brand">{formatBRL(perf.totals.revenueCents)}</strong> de comissão
                </p>
                <DailyChart points={perf.points} />
              </>
            ) : (
              <EmptyState
                icon={<ChartColumn className="size-6" />}
                title="Sem cliques ou vendas nesta semana"
                description="Crie um link rastreável na página de um produto e divulgue. Os cliques aparecem aqui. Não mostramos números inventados."
              />
            )}
          </div>
        </section>

        <section className="card p-5" aria-labelledby="atalhos">
          <h2 id="atalhos" className="font-semibold">
            Atalhos
          </h2>
          <ul className="mt-4 grid gap-2">
            {SHORTCUTS.map(({ href, label, text, icon: Icon }) => (
              <li key={href}>
                <Link href={href} className="flex items-center gap-3 rounded-xl border border-line p-3 transition-colors hover:border-brand/40 hover:bg-white/[0.03]">
                  <span className="grid size-9 place-items-center rounded-lg bg-brand/12 text-brand">
                    <Icon className="size-4" />
                  </span>
                  <span className="flex-1">
                    <span className="block text-sm font-semibold">{label}</span>
                    <span className="block text-xs text-muted">{text}</span>
                  </span>
                  <ArrowRight className="size-4 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="card p-5" aria-labelledby="projetos-recentes">
          <div className="flex items-center justify-between">
            <h2 id="projetos-recentes" className="font-semibold">
              Projetos recentes
            </h2>
            <Link href="/projetos" className="text-sm text-brand-300 hover:text-brand">
              Ver todos
            </Link>
          </div>
          {data.recentProjects.length ? (
            <ul className="mt-4 divide-y divide-line">
              {data.recentProjects.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span className="truncate font-medium">{p.name}</span>
                  <span className="shrink-0 text-xs text-muted">{formatDate(p.updated_at)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-4">
              <EmptyState
                icon={<FolderKanban className="size-6" />}
                title="Nenhum projeto ainda"
                description="Projetos organizam suas campanhas por produto ou nicho."
                action={<ButtonLink href="/projetos" size="sm">Criar projeto</ButtonLink>}
              />
            </div>
          )}
        </section>

        <section className="card p-5" aria-labelledby="creditos-recentes">
          <h2 id="creditos-recentes" className="font-semibold">
            Movimento de créditos
          </h2>
          {data.recentCredits.length ? (
            <ul className="mt-4 divide-y divide-line">
              {data.recentCredits.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate">{t.reason}</span>
                    <span className="text-xs text-muted">{formatDateTime(t.created_at)}</span>
                  </span>
                  <span className={t.amount > 0 ? "font-semibold text-success" : "font-semibold text-ink-soft"}>
                    {t.amount > 0 ? `+${t.amount}` : t.amount}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-4">
              <EmptyState icon={<Coins className="size-6" />} title="Sem movimentações" description="Créditos recebidos pelo plano e usados nas gerações aparecem aqui." />
            </div>
          )}
        </section>
      </div>
    </>
  );
}
