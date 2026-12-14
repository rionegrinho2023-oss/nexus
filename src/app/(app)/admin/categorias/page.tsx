import type { Metadata } from "next";
import { Alert } from "@/components/ui/form";
import { PageHeader } from "@/components/app/page-header";
import { listCategoriesForAdmin } from "@/lib/data/admin-catalog";
import { CategoryForm, DeleteCategoryButton } from "./category-forms";

export const metadata: Metadata = { title: "Categorias · Admin", robots: { index: false, follow: false } };

export default async function AdminCategoriesPage() {
  const { categories, failed } = await listCategoriesForAdmin();
  return (
    <>
      <PageHeader title="Categorias" description="Organizam o marketplace. A ordem define a posição na barra de categorias." />
      {failed && <Alert>Não foi possível carregar as categorias.</Alert>}
      <section className="card mb-4 p-5" aria-labelledby="nova-cat">
        <h2 id="nova-cat" className="mb-3 font-semibold">
          Nova categoria
        </h2>
        <CategoryForm />
      </section>
      <ul className="grid gap-3">
        {categories.map((c) => (
          <li key={c.id} className="card p-4">
            <details>
              <summary className="flex cursor-pointer list-none items-center gap-3">
                <span className="flex-1">
                  <span className="font-medium">{c.name}</span>
                  <span className="ml-2 text-xs text-muted">
                    /{c.slug} · {c.products} produto(s) · ordem {c.sort_order}
                  </span>
                </span>
                <span className="text-xs text-brand-300">Editar</span>
              </summary>
              <div className="mt-4 flex items-start gap-2 border-t border-line pt-4">
                <div className="flex-1">
                  <CategoryForm category={c} />
                </div>
                <DeleteCategoryButton category={c} />
              </div>
            </details>
          </li>
        ))}
      </ul>
    </>
  );
}
