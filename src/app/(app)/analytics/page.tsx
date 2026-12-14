import type { Metadata } from "next";
import Link from "next/link";
import { ChartColumn, Lock } from "lucide-react";
import { DailyChart } from "@/components/analytics/daily-chart";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { Alert } from "@/components/ui/form";
import { requireUser } from "@/lib/auth/dal";
import { clampPeriod, conversionRate, PERIODS, todaySP } from "@/lib/analytics";
import { getEntitlements } from "@/lib/billing/access";
import { getAnalytics, getManualSales, getPromotedProducts } from "@/lib/data/analytics";
import { cn, formatBRL, formatDate } from "@/lib/utils";
import { DeleteSaleButton } from "./delete-sale-button";
import { SaleForm } from "./sale-form";

export const metadata: Metadata = { title: "Analytics" };

export default async function AnalyticsPage({ searchParams }: PageProps<"/analytics">) {
  const user = await requireUser();
  const sp = await searchParams;
  const maxDays = (await getEntitlements())?.analyticsMaxDays ?? 7;
  const days = clampPeriod(Array.isArray(sp.dias) ? sp.dias[0] : sp.dias, maxDays);
  const [data, products, sales] = await Promise.all([getAnalytics(days), getPromotedProducts(user.id), getManualSales(user.id)]);

  return (
    <>
      <PageHeader title="Analytics" description="Cliques contados pelos seus links rastreáveis e vendas que você registra. Tudo seu, nada inventado." />

      <nav aria-label="Período" className="mb-4 flex flex-wrap items-center gap-2">
        {PERIODS.map((p) => {
          const locked = p > maxDays;
          return locked ? (
            <Link key={p} href="/assinatura" className="inline-flex h-9 items-center gap-1 rounded-full border border-line px-4 text-sm text-muted hover:text-ink" title="Disponível em planos maiores">
              <Lock className="size-3.5" /> {p} dias
            </Link>
          ) : (
            <Link
              key={p}
              href={`/analytics?dias=${p}`}
              aria-current={p === days ? "page" : undefined}
              className={cn("inline-flex h-9 items-center rounded-full border px-4 text-sm", p === days ? "border-brand bg-brand/10 text-ink" : "border-line text-muted hover:text-ink")}
            >
              {p} dias
            </Link>
          );
        })}
      </nav>

      {!data ? (
        <Alert>Não foi possível carregar os dados agora. Confira se a migração da Fase 5 foi aplicada no Supabase.</Alert>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Kpi label="Cliques" value={data.totals.clicks.toLocaleString("pt-BR")} />
            <Kpi label="Vendas" value={data.totals.conversions.toLocaleString("pt-BR")} />
            <Kpi label="Comissão" value={formatBRL(data.totals.revenueCents)} highlight />
            <Kpi label="Conversão" value={data.totals.rate === null ? "—" : `${data.totals.rate.toLocaleString("pt-BR")}%`} />
          </div>

          <section className="card mt-4 p-5" aria-labelledby="por-dia">
            <h2 id="por-dia" className="mb-4 font-semibold">
              Por dia
            </h2>
            <DailyChart points={data.points} />
          </section>

          <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <section className="card p-5" aria-labelledby="por-produto">
              <h2 id="por-produto" className="font-semibold">
                Por produto
              </h2>
              {data.products.length ? (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="text-xs text-muted">
                      <tr>
                        <th className="py-2 font-medium">Produto</th>
                        <th className="py-2 text-right font-medium">Cliques</th>
                        <th className="py-2 text-right font-medium">Vendas</th>
                        <th className="py-2 text-right font-medium">Comissão</th>
                        <th className="py-2 text-right font-medium">Conv.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {data.products.map((p) => {
                        const rate = conversionRate(p.conversions, p.clicks);
                        return (
                          <tr key={p.productId}>
                            <td className="max-w-48 truncate py-2 pr-2">
                              {p.slug ? (
                                <Link href={`/produtos/${p.slug}`} className="hover:text-brand">
                                  {p.name}
                                </Link>
                              ) : (
                                p.name
                              )}
                            </td>
                            <td className="py-2 text-right tabular-nums">{p.clicks.toLocaleString("pt-BR")}</td>
                            <td className="py-2 text-right tabular-nums">{p.conversions.toLocaleString("pt-BR")}</td>
                            <td className="py-2 text-right tabular-nums">{formatBRL(p.revenueCents)}</td>
                            <td className="py-2 text-right tabular-nums">{rate === null ? "—" : `${rate.toLocaleString("pt-BR")}%`}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="mt-4">
                  <EmptyState
                    icon={<ChartColumn className="size-6" />}
                    title="Sem dados neste período"
                    description="Crie um link rastreável na página de um produto e divulgue. Os cliques aparecem aqui."
                    action={
                      <Link href="/marketplace" className="text-sm text-brand-300 hover:text-brand">
                        Ir para o Marketplace
                      </Link>
                    }
                  />
                </div>
              )}
            </section>

            <section className="card p-5" aria-labelledby="registrar-venda">
              <h2 id="registrar-venda" className="font-semibold">
                Registrar venda
              </h2>
              <p className="mb-3 mt-1 text-sm text-muted">As plataformas não avisam o NEXUS das suas vendas. Registre aqui o que aparece no painel delas.</p>
              {products.length ? (
                <SaleForm products={products} today={todaySP()} />
              ) : (
                <p className="text-sm text-amber-200">Salve seu link de afiliado em algum produto para registrar vendas dele.</p>
              )}
            </section>
          </div>

          {sales.length > 0 && (
            <section className="card mt-4 p-5" aria-labelledby="vendas-registradas">
              <h2 id="vendas-registradas" className="font-semibold">
                Vendas registradas
              </h2>
              <ul className="mt-3 divide-y divide-line">
                {sales.map((s) => (
                  <li key={s.id} className="flex items-center gap-3 py-2 text-sm">
                    <span className="min-w-0 flex-1 truncate">
                      {s.productName}
                      {s.fromLab && <span className="ml-2 text-xs text-muted">(Laboratório)</span>}
                    </span>
                    <span className="text-muted">{formatDate(s.occurredAt)}</span>
                    <span className="tabular-nums">{s.quantity}×</span>
                    <span className="w-24 text-right tabular-nums">{formatBRL(s.valueCents)}</span>
                    <DeleteSaleButton id={s.id} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </>
  );
}

function Kpi({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={cn("card p-4", highlight && "border-brand/30 bg-brand/5")}>
      <p className="text-xs text-muted">{label}</p>
      <p className={cn("mt-1 text-xl font-bold tabular-nums", highlight && "text-brand")}>{value}</p>
    </div>
  );
}
