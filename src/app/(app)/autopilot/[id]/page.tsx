import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, Lightbulb } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { Alert } from "@/components/ui/form";
import { CopyButton } from "@/components/catalog/copy-button";
import { GOALS } from "@/config/ai";
import { requireUser } from "@/lib/auth/dal";
import { getCampaign } from "@/lib/data/ai";
import { formatDate, isUuid } from "@/lib/utils";
import { CampaignStatusSelect, DeleteCampaignButton } from "../campaign-controls";

export const metadata: Metadata = { title: "Campanha · Autopilot" };

export default async function CampaignPage({ params, searchParams }: PageProps<"/autopilot/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [campaign, sp] = await Promise.all([getCampaign(user.id, id), searchParams]);
  if (!campaign) notFound();
  const plan = campaign.content;
  const posts = plan?.posts ?? [];
  const byDay = new Map<number, typeof posts>();
  for (const p of posts) byDay.set(p.dia, [...(byDay.get(p.dia) ?? []), p]);

  return (
    <>
      <Link href="/autopilot" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ChevronLeft className="size-4" /> Autopilot
      </Link>
      <PageHeader
        title={campaign.name}
        description={[campaign.product?.name, GOALS[campaign.style as keyof typeof GOALS], plan?.dias ? `${plan.dias} dias` : null, campaign.platform, `criada em ${formatDate(campaign.created_at)}`]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <div className="flex items-center gap-2">
            <CampaignStatusSelect id={campaign.id} status={campaign.status} />
            <DeleteCampaignButton id={campaign.id} name={campaign.name} />
          </div>
        }
      />
      {sp.criada && (
        <div className="mb-4">
          <Alert tone="success">Plano criado. Revise os textos antes de publicar.</Alert>
        </div>
      )}
      {plan?.resumo && <p className="card p-4 text-sm leading-relaxed text-ink-soft">{plan.resumo}</p>}

      <ol className="mt-6 grid gap-6">
        {[...byDay.entries()].map(([day, items]) => (
          <li key={day}>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-brand-300">Dia {day}</h2>
            <div className="grid gap-3">
              {items.map((p, i) => (
                <article key={i} className="card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-muted">{[p.canal, p.formato, p.horario].filter(Boolean).join(" · ")}</p>
                      <h3 className="mt-1 font-medium">{p.titulo}</h3>
                    </div>
                    <CopyButton value={p.texto} />
                  </div>
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-ink-soft">{p.texto}</p>
                </article>
              ))}
            </div>
          </li>
        ))}
      </ol>

      {plan?.dicas?.length ? (
        <section className="mt-8">
          <h2 className="font-semibold">Dicas</h2>
          <ul className="mt-2 grid gap-2">
            {plan.dicas.map((d, i) => (
              <li key={i} className="flex gap-2 text-sm text-ink-soft">
                <Lightbulb className="mt-0.5 size-4 shrink-0 text-brand" /> {d}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {campaign.product && (
        <p className="mt-8 text-sm">
          <Link href={`/produtos/${campaign.product.slug}`} className="text-brand-300 hover:underline">
            Abrir o produto para pegar seu link de afiliado
          </Link>
        </p>
      )}
    </>
  );
}
