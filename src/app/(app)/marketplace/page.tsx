import type { Metadata } from "next";
import Link from "next/link";
import { Search, ShoppingBag } from "lucide-react";
import { buttonClasses } from "@/components/ui";
import { Alert } from "@/components/ui/form";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { Pager } from "@/components/catalog/pager";
import { ProductCard } from "@/components/catalog/product-card";
import { Select } from "@/components/catalog/select";
import { isCurrentUserAdmin, requireUser } from "@/lib/auth/dal";
import { getFavoriteIds, listCategories, listProducts, PAGE_SIZE } from "@/lib/data/catalog";
import { firstParams, marketplaceFiltersSchema, PLATFORMS, PRODUCT_TYPES, SORTS } from "@/lib/validation/catalog";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Marketplace" };

export default async function MarketplacePage({ searchParams }: PageProps<"/marketplace">) {
  const user = await requireUser();
  const raw = firstParams(await searchParams);
  const filters = marketplaceFiltersSchema.parse(raw);
  const [{ products, total, failed }, categories, favorites, isAdmin] = await Promise.all([
    listProducts(filters),
    listCategories(),
    getFavoriteIds(user.id),
    isCurrentUserAdmin(),
  ]);
  const hasFilters = Boolean(filters.q || filters.categoria || filters.tipo || filters.plataforma);
  const keep = { q: filters.q, tipo: filters.tipo, plataforma: filters.plataforma, ordenar: filters.ordenar === "populares" ? undefined : filters.ordenar };
  const catHref = (slug?: string) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...keep, categoria: slug })) if (v) sp.set(k, v);
    const qs = sp.toString();
    return qs ? `/marketplace?${qs}` : "/marketplace";
  };

  return (
    <>
      <PageHeader title="Marketplace" description="Escolha produtos para divulgar, compare comissões e salve seus favoritos." />

      <nav aria-label="Categorias" className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1">
        {[{ slug: undefined, name: "Todas" }, ...categories].map((c) => {
          const active = filters.categoria === c.slug;
          return (
            <Link
              key={c.slug ?? "todas"}
              href={catHref(c.slug)}
              aria-current={active ? "page" : undefined}
              className={cn(
                "whitespace-nowrap rounded-full border px-4 py-2 text-sm transition-colors",
                active ? "border-brand bg-brand text-white" : "border-line-strong text-ink-soft hover:border-brand/50 hover:text-ink",
              )}
            >
              {c.name}
            </Link>
          );
        })}
      </nav>

      <form method="get" action="/marketplace" role="search" className="card mb-6 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto] lg:items-end">
        {filters.categoria && <input type="hidden" name="categoria" value={filters.categoria} />}
        <label className="grid gap-1.5 text-sm sm:col-span-2 lg:col-span-1">
          <span className="font-medium text-ink-soft">Buscar</span>
          <span className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              name="q"
              defaultValue={filters.q}
              maxLength={80}
              placeholder="Nome do produto"
              className="h-11 w-full rounded-xl border border-line-strong bg-black/40 pl-9 pr-3 text-sm text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
            />
          </span>
        </label>
        <Select label="Tipo" name="tipo" defaultValue={filters.tipo ?? ""}>
          <option value="">Todos</option>
          {Object.entries(PRODUCT_TYPES).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
        <Select label="Plataforma" name="plataforma" defaultValue={filters.plataforma ?? ""}>
          <option value="">Todas</option>
          {PLATFORMS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </Select>
        <Select label="Ordenar" name="ordenar" defaultValue={filters.ordenar}>
          {Object.entries(SORTS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
        <div className="flex gap-2 sm:col-span-2 lg:col-span-1">
          <button type="submit" className={buttonClasses("primary", "md", "flex-1 lg:flex-none")}>
            Filtrar
          </button>
          {hasFilters && (
            <Link href="/marketplace" className={buttonClasses("ghost", "md")}>
              Limpar
            </Link>
          )}
        </div>
      </form>

      {failed && <Alert>Não foi possível carregar os produtos. Atualize a página em instantes.</Alert>}

      <p className="mb-3 text-sm text-muted" aria-live="polite">
        {total === 1 ? "1 produto" : `${total.toLocaleString("pt-BR")} produtos`}
        {filters.q && <> para “{filters.q}”</>}
      </p>

      {products.length ? (
        <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} isFavorite={favorites.has(p.id)} />
          ))}
        </div>
      ) : (
        !failed && (
          <EmptyState
            icon={<ShoppingBag className="size-6" />}
            title={hasFilters ? "Nenhum produto com esses filtros" : "Nenhum produto publicado ainda"}
            description={
              hasFilters
                ? "Tente outra busca ou limpe os filtros."
                : isAdmin
                  ? "Cadastre e publique produtos no painel admin para eles aparecerem aqui."
                  : "Os produtos aparecem aqui assim que forem publicados pela equipe."
            }
            action={
              hasFilters ? (
                <Link href="/marketplace" className={buttonClasses("secondary", "sm")}>
                  Limpar filtros
                </Link>
              ) : isAdmin ? (
                <Link href="/admin/produtos/novo" className={buttonClasses("primary", "sm")}>
                  Cadastrar produto
                </Link>
              ) : undefined
            }
          />
        )
      )}

      <Pager basePath="/marketplace" params={{ ...keep, categoria: filters.categoria }} page={filters.pagina} total={total} pageSize={PAGE_SIZE} />
    </>
  );
}
