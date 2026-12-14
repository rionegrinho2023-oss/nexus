import type { Metadata } from "next";
import Link from "next/link";
import { Pencil, Plus, Search } from "lucide-react";
import { z } from "zod";
import { buttonClasses, DemoBadge } from "@/components/ui";
import { Alert } from "@/components/ui/form";
import { PageHeader } from "@/components/app/page-header";
import { Pager } from "@/components/catalog/pager";
import { listProductsForAdmin } from "@/lib/data/admin-catalog";
import { ADMIN_PAGE_SIZE } from "@/lib/data/admin";
import { firstParams } from "@/lib/validation/catalog";
import { formatBRL, formatDate } from "@/lib/utils";
import { DeleteProductButton, PublishToggle } from "./row-actions";

export const metadata: Metadata = { title: "Produtos · Admin", robots: { index: false, follow: false } };

const filtersSchema = z.object({
  q: z.string().trim().max(80).optional().catch(undefined),
  status: z.enum(["publicado", "rascunho", "revisar"]).optional().catch(undefined),
  pagina: z.coerce.number().int().min(1).max(10000).catch(1).default(1),
});

export default async function AdminProductsPage({ searchParams }: PageProps<"/admin/produtos">) {
  const f = filtersSchema.parse(firstParams(await searchParams));
  const { products, total, failed } = await listProductsForAdmin({ q: f.q, status: f.status, page: f.pagina });

  return (
    <>
      <PageHeader
        title="Produtos"
        description="Cadastre, publique e organize o catálogo do marketplace."
        actions={
          <Link href="/admin/produtos/novo" className={buttonClasses("primary", "sm")}>
            <Plus className="size-4" /> Novo produto
          </Link>
        }
      />
      <form method="get" role="search" className="mb-4 flex flex-wrap gap-2">
        <span className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            name="q"
            defaultValue={f.q}
            maxLength={80}
            aria-label="Buscar produto"
            placeholder="Buscar produto"
            className="h-10 w-full rounded-full border border-line-strong bg-black/40 pl-9 pr-3 text-sm focus:border-brand focus:outline-none"
          />
        </span>
        <select name="status" defaultValue={f.status ?? ""} aria-label="Situação" className="h-10 rounded-full border border-line-strong bg-black/40 px-3 text-sm">
          <option value="">Todos</option>
          <option value="publicado">Publicados</option>
          <option value="rascunho">Rascunhos</option>
          <option value="revisar">Para revisar</option>
        </select>
        <button type="submit" className={buttonClasses("secondary", "sm", "h-10")}>
          Filtrar
        </button>
      </form>

      {failed && <Alert>Não foi possível carregar os produtos.</Alert>}
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-line text-xs uppercase tracking-wider text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">Produto</th>
              <th scope="col" className="px-4 py-3 font-medium">Preço</th>
              <th scope="col" className="px-4 py-3 font-medium">Comissão</th>
              <th scope="col" className="px-4 py-3 font-medium">Favoritos</th>
              <th scope="col" className="px-4 py-3 font-medium">Situação</th>
              <th scope="col" className="px-4 py-3 font-medium"><span className="sr-only">Ações</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {products.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3">
                  <Link href={`/admin/produtos/${p.id}`} className="font-medium hover:text-brand">
                    {p.name}
                  </Link>
                  <p className="text-xs text-muted">
                    {p.category?.name ?? "Sem categoria"} · {p.source_platform} · {formatDate(p.updated_at)}
                  </p>
                  {p.is_demo && <DemoBadge className="mt-1" />}
                </td>
                <td className="px-4 py-3">{formatBRL(p.price_cents)}</td>
                <td className="px-4 py-3">{formatBRL(p.commission_cents)}</td>
                <td className="px-4 py-3">{p.favorites_count}</td>
                <td className="px-4 py-3">
                  <span className={p.is_published ? "rounded-full bg-success/15 px-2 py-0.5 text-xs text-success" : "rounded-full bg-white/5 px-2 py-0.5 text-xs text-muted"}>
                    {p.is_published ? "Publicado" : "Rascunho"}
                  </span>
                  {(p.needs_review || p.price_cents == null || p.commission_cents == null) && !p.is_published && (
                    <span className="ml-1 rounded-full bg-warning/15 px-2 py-0.5 text-xs text-warning">Revisar</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <PublishToggle id={p.id} name={p.name} published={p.is_published} />
                    <Link href={`/admin/produtos/${p.id}`} aria-label={`Editar ${p.name}`} title="Editar" className="grid size-9 place-items-center rounded-lg text-muted hover:bg-white/5 hover:text-ink">
                      <Pencil className="size-4" />
                    </Link>
                    <DeleteProductButton id={p.id} name={p.name} />
                  </div>
                </td>
              </tr>
            ))}
            {!products.length && !failed && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-muted">
                  Nenhum produto. Clique em “Novo produto” para cadastrar.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pager basePath="/admin/produtos" params={{ q: f.q, status: f.status }} page={f.pagina} total={total} pageSize={ADMIN_PAGE_SIZE} />
    </>
  );
}
