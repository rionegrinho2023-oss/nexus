import type { Metadata } from "next";
import Link from "next/link";
import { Clapperboard, Search } from "lucide-react";
import { z } from "zod";
import { buttonClasses } from "@/components/ui";
import { Alert } from "@/components/ui/form";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { Pager } from "@/components/catalog/pager";
import { Select } from "@/components/catalog/select";
import { VideoCard } from "@/components/catalog/video-card";
import { requireUser } from "@/lib/auth/dal";
import { listCategories, listVideos, PAGE_SIZE } from "@/lib/data/catalog";
import { SLUG_RE } from "@/lib/slug";
import { firstParams } from "@/lib/validation/catalog";

export const metadata: Metadata = { title: "Vídeos" };

const filtersSchema = z.object({
  q: z.string().trim().max(80).optional().catch(undefined),
  formato: z.enum(["vertical", "horizontal", "quadrado"]).optional().catch(undefined),
  categoria: z.string().regex(SLUG_RE).max(80).optional().catch(undefined),
  pagina: z.coerce.number().int().min(1).max(1000).catch(1).default(1),
});

export default async function VideosPage({ searchParams }: PageProps<"/videos">) {
  await requireUser();
  const filters = filtersSchema.parse(firstParams(await searchParams));
  const [{ videos, total, failed }, categories] = await Promise.all([listVideos(filters), listCategories()]);
  const hasFilters = Boolean(filters.q || filters.formato || filters.categoria);

  return (
    <>
      <PageHeader title="Biblioteca de vídeos" description="Vídeos prontos dos produtos do marketplace para você divulgar." />
      <form method="get" action="/videos" role="search" className="card mb-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto] lg:items-end">
        <label className="grid gap-1.5 text-sm sm:col-span-2 lg:col-span-1">
          <span className="font-medium text-ink-soft">Buscar</span>
          <span className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              name="q"
              defaultValue={filters.q}
              maxLength={80}
              placeholder="Título do vídeo"
              className="h-11 w-full rounded-xl border border-line-strong bg-black/40 pl-9 pr-3 text-sm text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
            />
          </span>
        </label>
        <Select label="Categoria" name="categoria" defaultValue={filters.categoria ?? ""}>
          <option value="">Todas</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </Select>
        <Select label="Formato" name="formato" defaultValue={filters.formato ?? ""}>
          <option value="">Todos</option>
          <option value="vertical">Vertical 9:16</option>
          <option value="horizontal">Horizontal 16:9</option>
          <option value="quadrado">Quadrado 1:1</option>
        </Select>
        <div className="flex gap-2 sm:col-span-2 lg:col-span-1">
          <button type="submit" className={buttonClasses("primary", "md", "flex-1 lg:flex-none")}>
            Filtrar
          </button>
          {hasFilters && (
            <Link href="/videos" className={buttonClasses("ghost", "md")}>
              Limpar
            </Link>
          )}
        </div>
      </form>

      {failed && <Alert>Não foi possível carregar os vídeos.</Alert>}
      <p className="mb-3 text-sm text-muted">{total === 1 ? "1 vídeo" : `${total.toLocaleString("pt-BR")} vídeos`}</p>

      {videos.length ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {videos.map((v) => (
            <VideoCard key={v.id} video={v} product={v.product} />
          ))}
        </div>
      ) : (
        !failed && (
          <EmptyState
            icon={<Clapperboard className="size-6" />}
            title={hasFilters ? "Nenhum vídeo com esses filtros" : "Nenhum vídeo ainda"}
            description={hasFilters ? "Tente outra busca ou limpe os filtros." : "Os vídeos aparecem aqui quando forem adicionados aos produtos."}
          />
        )
      )}
      <Pager basePath="/videos" params={{ q: filters.q, formato: filters.formato, categoria: filters.categoria }} page={filters.pagina} total={total} pageSize={PAGE_SIZE} />
    </>
  );
}
