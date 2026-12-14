import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Trophy } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { CopyButton } from "@/components/catalog/copy-button";
import { Badge } from "@/components/ui";
import { requireUser } from "@/lib/auth/dal";
import { conversionRate, todaySP } from "@/lib/analytics";
import { getTest } from "@/lib/data/lab";
import { MIN_CLICKS_FOR_LEADER, pickLeader } from "@/lib/lab";
import { cn, formatBRL, isUuid } from "@/lib/utils";
import { SaleForm } from "../../analytics/sale-form";
import { TestControls } from "./test-controls";

export const metadata: Metadata = { title: "Teste do Laboratório" };

export default async function LabTestPage({ params }: PageProps<"/laboratorio/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const data = await getTest(user.id, id);
  if (!data) notFound();
  const { test, variants } = data;
  const leader = pickLeader(variants);
  const running = test.status === "running";

  return (
    <>
      <Link href="/laboratorio" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ChevronLeft className="size-4" /> Laboratório
      </Link>
      <PageHeader
        title={test.name}
        description={test.product ? `Produto: ${test.product.name}` : "Produto removido"}
        actions={<TestControls testId={test.id} status={test.status} />}
      />

      <div className="card mb-4 p-4 text-sm">
        {leader ? (
          <p className="flex items-center gap-2">
            <Trophy className="size-4 text-brand" />
            <span>
              Líder: <strong>{variants.find((v) => v.id === leader.id)?.title}</strong>, com {leader.reason}.
            </span>
          </p>
        ) : (
          <p className="text-muted">
            Ainda sem líder: cada variação precisa de pelo menos {MIN_CLICKS_FOR_LEADER} cliques e uma diferença clara. Divulgue cada link no mesmo tipo de lugar para a comparação ser justa.
          </p>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {variants.map((v, i) => {
          const rate = conversionRate(v.conversions, v.clicks);
          return (
            <article key={v.id} className={cn("card p-5", leader?.id === v.id && "border-brand/50")}>
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-semibold">
                  {String.fromCharCode(65 + i)}. {v.title}
                </h2>
                {leader?.id === v.id && <Badge className="border-brand/40 text-brand">Líder</Badge>}
              </div>
              {v.body && <p className="mt-2 whitespace-pre-line text-sm text-ink-soft">{v.body}</p>}
              <dl className="mt-4 grid grid-cols-4 gap-2 text-center">
                <Stat label="Cliques" value={v.clicks.toLocaleString("pt-BR")} />
                <Stat label="Vendas" value={v.conversions.toLocaleString("pt-BR")} />
                <Stat label="Comissão" value={formatBRL(v.revenueCents)} />
                <Stat label="Conv." value={rate === null ? "—" : `${rate.toLocaleString("pt-BR")}%`} />
              </dl>
              {v.link && (
                <div className="mt-4 flex items-center gap-2 rounded-xl border border-line p-2">
                  <span className="min-w-0 flex-1 truncate font-mono text-xs text-muted">{v.link.url}</span>
                  {v.link.isActive ? <CopyButton value={v.link.url} label="Copiar" /> : <span className="text-xs text-muted">Pausado</span>}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {running && test.product && (
        <section className="card mt-4 max-w-xl p-5" aria-labelledby="venda-variacao">
          <h2 id="venda-variacao" className="font-semibold">
            Registrar venda de uma variação
          </h2>
          <p className="mb-3 mt-1 text-sm text-muted">Se a plataforma mostra de qual link veio a venda, registre aqui para comparar as variações.</p>
          <SaleForm products={[]} fixedProductId={test.product.id} creatives={variants.map((v, i) => ({ id: v.id, title: `${String.fromCharCode(65 + i)}. ${v.title}` }))} today={todaySP()} />
        </section>
      )}
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-white/[0.03] p-2">
      <dt className="text-[11px] text-muted">{label}</dt>
      <dd className="text-sm font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
