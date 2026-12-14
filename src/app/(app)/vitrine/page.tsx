import type { Metadata } from "next";
import Link from "next/link";
import { Flame, Search, Sparkles } from "lucide-react";
import { z } from "zod";
import { buttonClasses } from "@/components/ui";
import { Alert } from "@/components/ui/form";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { Pager } from "@/components/catalog/pager";
import { Select } from "@/components/catalog/select";
import { ViralCard } from "@/components/viral/viral-card";
import { LockedViralCard, ViralUpsell } from "@/components/viral/locked-card";
import { getEntitlements } from "@/lib/billing/access";
import { isCurrentUserAdmin, requireUser } from "@/lib/auth/dal";
import { listCategories, PAGE_SIZE } from "@/lib/data/catalog";
import { listFreeViralVideoIds, listViralVideos } from "@/lib/data/viral";
import { SLUG_RE } from "@/lib/slug";
import { firstParams, VIRAL_ORDERS, VIRAL_PERIODS } from "@/lib/validation/catalog";

export const metadata: Metadata = { title: "Vitrine viral" };

const filtersSchema = z.object({
  q: z.string().trim().max(80).optional().catch(undefined),
  categoria: z.string().regex(SLUG_RE).max(80).optional().catch(undefined),
  periodo: z.enum(["7", "30", "90"]).optional().catch(undefined),
  ia: z.literal("1").optional().catch(undefined),
  ordem: z.enum(["cliques", "recentes", "faturamento", "vendas", "views", "likes"]).catch("cliques").default("cliques"),
  pagina: z.coerce.number().int().min(1).max(1000).catch(1).default(1),
  indisponivel: z.string().optional().catch(undefined),
});

export default async function ViralShowcasePage({ searchParams }: PageProps<"/vitrine">) {
  await requireUser();
  const f = filtersSchema.parse(firstParams(await searchParams));
  const [{ videos, total, failed }, categories, isAdmin, ent] = await Promise.all([listViralVideos({ ...f, ia: f.ia === "1" }), listCategories(), isCurrentUserAdmin(), getEntitlements()]);
  const hasFilters = Boolean(f.q || f.categoria || f.periodo || f.ia);
  // Assinante (ou admin, ou pagamentos ainda desligados) vê tudo. Quem não assina vê só os achados mais novos.
  const full = Boolean(ent?.canUseAi);
  const freeIds = full ? null : await listFreeViralVideoIds();
  const lockedCount = freeIds ? Math.max(0, total - videos.filter((v) => freeIds.has(v.id)).length) : 0;

  return (
    <>
      <PageHeader title="Vitrine viral" description="Vídeos do TikTok que estão vendendo, com o produto e o link da loja. Veja por que cada um funciona e gere roteiros parecidos para o seu produto." />
      {f.indisponivel && <div className="mb-4"><Alert>Esse link não está mais disponível.</Alert></div>}
      <form method="get" action="/vitrine" role="search" className="card mb-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr] lg:items-end">
        <label className="grid gap-1.5 text-sm sm:col-span-2 lg:col-span-1">
          <span className="font-medium text-ink-soft">Buscar</span>
          <span className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              name="q"
              defaultValue={f.q}
              maxLength={80}
              placeholder="Título, produto ou o que é falado"
              className="h-11 w-full rounded-xl border border-line-strong bg-black/40 pl-9 pr-3 text-sm text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
            />
          </span>
        </label>
        <Select label="Categoria" name="categoria" defaultValue={f.categoria ?? ""}>
          <option value="">Todas</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </Select>
        <Select label="Ordenar" name="ordem" defaultValue={f.ordem}>
          {Object.entries(VIRAL_ORDERS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
        <Select label="Período" name="periodo" defaultValue={f.periodo ?? ""}>
          <option value="">Todos</option>
          {Object.entries(VIRAL_PERIODS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
        <label className="flex h-11 cursor-pointer items-center gap-2 self-end rounded-xl border border-line-strong px-3 text-sm text-ink-soft hover:border-brand">
          <input type="checkbox" name="ia" value="1" defaultChecked={f.ia === "1"} className="size-4 accent-brand" />
          <Sparkles className="size-4 text-brand" /> Só vídeos feitos com IA
        </label>
        <div className="flex gap-2 sm:col-span-2 lg:col-span-1 lg:col-start-4">
          <button type="submit" className={buttonClasses("primary", "md", "flex-1 lg:flex-none")}>
            Filtrar
          </button>
          {hasFilters && (
            <Link href="/vitrine" className={buttonClasses("ghost", "md")}>
              Limpar
            </Link>
          )}
        </div>
      </form>

      {freeIds && !failed && total > 0 && <ViralUpsell free={freeIds.size} locked={lockedCount} />}
      {failed && <Alert>Não foi possível carregar a vitrine.</Alert>}
      <p className="mb-3 text-sm text-muted">
        {total === 1 ? "1 vídeo" : `${total.toLocaleString("pt-BR")} vídeos`}
        {["faturamento", "vendas", "views", "likes"].includes(f.ordem) && " · ordenados pelos números cadastrados, com fonte e data. Quem não tem o número fica no fim."}
      </p>
      {videos.length ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {videos.map((v) => (freeIds && !freeIds.has(v.id) ? <LockedViralCard key={v.id} /> : <ViralCard key={v.id} video={v} isAdmin={isAdmin} />))}
        </div>
      ) : (
        !failed && (
          <EmptyState
            icon={<Flame className="size-6" />}
            title={hasFilters ? "Nenhum vídeo com esses filtros" : "A vitrine ainda está vazia"}
            description={hasFilters ? "Tente outra busca ou limpe os filtros." : "Os vídeos aparecem aqui quando o admin adicionar."}
          />
        )
      )}
      <Pager basePath="/vitrine" params={{ q: f.q, categoria: f.categoria, periodo: f.periodo, ia: f.ia, ordem: f.ordem === "cliques" ? undefined : f.ordem }} page={f.pagina} total={total} pageSize={PAGE_SIZE} />
    </>
  );
}
