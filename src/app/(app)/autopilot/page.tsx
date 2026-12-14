import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Rocket } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { AiNeedsPlan, AiNotConfigured, AiUsage } from "@/components/ai/ai-notice";
import { getEntitlements } from "@/lib/billing/access";
import { CAMPAIGN_STATUS as STATUS_LABEL, GOALS } from "@/config/ai";
import { isAiConfigured } from "@/lib/ai/claude";
import { getAiUsageToday } from "@/lib/ai/quota";
import { isCurrentUserAdmin, requireUser } from "@/lib/auth/dal";
import { listCampaigns, listProductOptions } from "@/lib/data/ai";
import { cn, formatDate, isUuid } from "@/lib/utils";
import { firstParams } from "@/lib/validation/catalog";
import { AutopilotForm } from "./autopilot-form";

export const metadata: Metadata = { title: "Autopilot" };

export default async function AutopilotPage({ searchParams }: PageProps<"/autopilot">) {
  const user = await requireUser();
  const sp = firstParams(await searchParams);
  const [products, { campaigns, failed }, used, isAdmin] = await Promise.all([
    listProductOptions(),
    listCampaigns(user.id),
    getAiUsageToday(user.id),
    isCurrentUserAdmin(),
  ]);
  const configured = isAiConfigured();
  const ent = await getEntitlements();
  const allowed = Boolean(ent?.canUseAi);
  const preselect = typeof sp.produto === "string" && isUuid(sp.produto) && products.some((p) => p.id === sp.produto) ? sp.produto : undefined;

  return (
    <>
      <PageHeader
        title="Autopilot"
        description="Escolha produto, objetivo e canais: a IA monta um plano de posts dia a dia, pronto para copiar."
        actions={<AiUsage used={used} isAdmin={isAdmin} />}
      />
      {!configured && <AiNotConfigured isAdmin={isAdmin} />}
      {configured && !allowed && <AiNeedsPlan />}
      {configured && products.length === 0 && (
        <p className="mb-4 text-sm text-muted">
          Ainda não há produtos publicados no{" "}
          <Link href="/marketplace" className="text-brand-300 hover:underline">
            marketplace
          </Link>
          .
        </p>
      )}
      <AutopilotForm products={products} disabled={!configured || !allowed} defaultProductId={preselect} />
      <p className="mt-2 text-xs text-muted">O Nexus não publica nada sozinho: você revisa e posta nas suas redes.</p>

      <section className="mt-10" aria-labelledby="campanhas">
        <h2 id="campanhas" className="text-lg font-semibold">
          Suas campanhas
        </h2>
        {failed && <p className="mt-2 text-sm text-danger">Não foi possível carregar as campanhas.</p>}
        {!failed && campaigns.length === 0 && (
          <div className="mt-4">
            <EmptyState icon={<Rocket className="size-6" />} title="Nenhuma campanha ainda" description="Gere o primeiro plano no formulário acima." />
          </div>
        )}
        <ul className="mt-4 grid gap-2">
          {campaigns.map((c) => (
            <li key={c.id}>
              <Link href={`/autopilot/${c.id}`} className="card flex items-center gap-3 p-4 hover:border-brand/40">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{c.name}</span>
                  <span className="block text-xs text-muted">
                    {[c.product?.name, GOALS[c.style as keyof typeof GOALS], `${c.content?.posts?.length ?? 0} posts`, formatDate(c.created_at)].filter(Boolean).join(" · ")}
                  </span>
                </span>
                <span className={cn("rounded-full px-2.5 py-1 text-xs", c.status === "active" ? "bg-brand/15 text-brand-300" : "bg-white/5 text-muted")}>
                  {STATUS_LABEL[c.status]}
                </span>
                <ChevronRight className="size-4 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
