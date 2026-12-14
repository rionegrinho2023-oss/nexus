import type { Metadata } from "next";
import Link from "next/link";
import { History } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { AiNeedsPlan, AiNotConfigured, AiUsage } from "@/components/ai/ai-notice";
import { getEntitlements } from "@/lib/billing/access";
import { StudioResult } from "@/components/ai/studio-result";
import { STUDIO_KINDS, TONES } from "@/config/ai";
import { isAiConfigured } from "@/lib/ai/claude";
import { getAiUsageToday } from "@/lib/ai/quota";
import { isCurrentUserAdmin, requireUser } from "@/lib/auth/dal";
import { listGenerations, listProductOptions } from "@/lib/data/ai";
import { firstParams } from "@/lib/validation/catalog";
import { formatDateTime, isUuid } from "@/lib/utils";
import { StudioForm } from "./studio-form";
import { DeleteGenerationButton } from "./history";

export const metadata: Metadata = { title: "Studio IA" };

export default async function StudioPage({ searchParams }: PageProps<"/studio">) {
  const user = await requireUser();
  const sp = firstParams(await searchParams);
  const [products, { generations, failed }, used, isAdmin] = await Promise.all([
    listProductOptions(),
    listGenerations(user.id),
    getAiUsageToday(user.id),
    isCurrentUserAdmin(),
  ]);
  const configured = isAiConfigured();
  const ent = await getEntitlements();
  const allowed = Boolean(ent?.canUseAi);
  const preselect = typeof sp.produto === "string" && isUuid(sp.produto) && products.some((p) => p.id === sp.produto) ? sp.produto : undefined;

  return (
    <>
      <PageHeader title="Studio IA" description="Legendas, roteiros, anúncios e mensagens a partir de um produto." actions={<AiUsage used={used} isAdmin={isAdmin} />} />
      {!configured && <AiNotConfigured isAdmin={isAdmin} />}
      {configured && !allowed && <AiNeedsPlan />}
      <StudioForm products={products} disabled={!configured || !allowed} defaultProductId={preselect} />

      <section className="mt-10" aria-labelledby="historico">
        <h2 id="historico" className="flex items-center gap-2 text-lg font-semibold">
          <History className="size-5 text-brand" /> Histórico
        </h2>
        {failed && <p className="mt-2 text-sm text-danger">Não foi possível carregar o histórico.</p>}
        {!failed && generations.length === 0 && <p className="mt-2 text-sm text-muted">Os textos que você gerar ficam salvos aqui.</p>}
        <ul className="mt-4 grid gap-3">
          {generations.map((g) => (
            <li key={g.id} className="card p-4">
              <details>
                <summary className="flex cursor-pointer list-none items-center gap-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {STUDIO_KINDS[g.kind as keyof typeof STUDIO_KINDS]?.label ?? g.kind}
                      {g.product ? ` · ${g.product.name}` : g.input.about ? ` · ${g.input.about.slice(0, 60)}` : ""}
                    </span>
                    <span className="block text-xs text-muted">
                      {formatDateTime(g.created_at)}
                      {g.input.tone ? ` · ${TONES[g.input.tone as keyof typeof TONES] ?? g.input.tone}` : ""} · {g.output.variacoes?.length ?? 0} variação(ões)
                    </span>
                  </span>
                  <span className="text-xs text-brand-300">Ver</span>
                </summary>
                <div className="mt-4 border-t border-line pt-4">
                  {g.output?.variacoes ? <StudioResult output={g.output} /> : <p className="text-sm text-muted">Conteúdo indisponível.</p>}
                  <div className="mt-3 flex items-center justify-between">
                    {g.product ? (
                      <Link href={`/produtos/${g.product.slug}`} className="text-sm text-brand-300 hover:underline">
                        Ver produto
                      </Link>
                    ) : (
                      <span />
                    )}
                    <DeleteGenerationButton id={g.id} />
                  </div>
                </div>
              </details>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
