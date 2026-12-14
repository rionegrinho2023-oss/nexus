import type { Metadata } from "next";
import Link from "next/link";
import { Heart, MousePointerClick, Radar, Users } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { ProductImage } from "@/components/catalog/product-image";
import { DemoBadge } from "@/components/ui";
import { Alert } from "@/components/ui/form";
import { requireUser } from "@/lib/auth/dal";
import { getRadar } from "@/lib/data/radar";
import { cn, formatBRL } from "@/lib/utils";

export const metadata: Metadata = { title: "Radar" };

const PERIODS = [7, 30] as const;

export default async function RadarPage({ searchParams }: PageProps<"/radar">) {
  await requireUser();
  const sp = await searchParams;
  const days = String(Array.isArray(sp.dias) ? sp.dias[0] : sp.dias) === "30" ? 30 : 7;
  const items = await getRadar(days);

  return (
    <>
      <PageHeader
        title="Radar"
        description="Produtos com mais movimento entre os afiliados do NEXUS: cliques nos links rastreáveis, novos favoritos e quantas pessoas divulgam. Só totais, ninguém é identificado."
      />
      <nav aria-label="Período" className="mb-4 flex gap-2">
        {PERIODS.map((p) => (
          <Link
            key={p}
            href={`/radar?dias=${p}`}
            aria-current={p === days ? "page" : undefined}
            className={cn("inline-flex h-9 items-center rounded-full border px-4 text-sm", p === days ? "border-brand bg-brand/10 text-ink" : "border-line text-muted hover:text-ink")}
          >
            {p} dias
          </Link>
        ))}
      </nav>

      {items === null ? (
        <Alert>Não foi possível carregar o Radar agora. Confira se a migração da Fase 5 foi aplicada no Supabase.</Alert>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<Radar className="size-6" />}
          title="Ainda sem movimento"
          description="O Radar mostra só atividade real dentro do NEXUS. Quando afiliados criarem links rastreáveis e favoritarem produtos, o ranking aparece aqui."
          action={
            <Link href="/marketplace" className="text-sm text-brand-300 hover:text-brand">
              Ver o Marketplace
            </Link>
          }
        />
      ) : (
        <ol className="grid gap-3">
          {items.map(({ product, clicks, newFavorites, promoters }, i) => (
            <li key={product.id}>
              <Link href={`/produtos/${product.slug}`} className="card flex items-center gap-4 p-3 transition-colors hover:border-brand/40">
                <span className="w-6 shrink-0 text-center text-lg font-bold text-muted">{i + 1}</span>
                <div className="relative w-16 shrink-0 overflow-hidden rounded-lg sm:w-20">
                  <ProductImage src={product.image_url} alt={product.name} type={product.product_type} />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{product.name}</p>
                  <p className="text-xs text-muted">
                    {product.commission_cents != null && <>Comissão {formatBRL(product.commission_cents)} · </>}
                    {product.source_platform}
                  </p>
                  {product.is_demo && <DemoBadge className="mt-1" label="Produto demonstrativo" />}
                </div>
                <dl className="grid shrink-0 grid-cols-3 gap-3 text-center text-sm sm:gap-6">
                  <Stat icon={<MousePointerClick className="size-4" />} label="Cliques" value={clicks} />
                  <Stat icon={<Heart className="size-4" />} label="Favoritaram" value={newFavorites} />
                  <Stat icon={<Users className="size-4" />} label="Divulgando" value={promoters} />
                </dl>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div>
      <dt className="flex items-center justify-center gap-1 text-[11px] text-muted">
        <span className="hidden text-brand sm:inline">{icon}</span>
        {label}
      </dt>
      <dd className="font-semibold tabular-nums">{value.toLocaleString("pt-BR")}</dd>
    </div>
  );
}
