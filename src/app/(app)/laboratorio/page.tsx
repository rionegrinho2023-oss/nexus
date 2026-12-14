import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, FlaskConical } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/app/page-header";
import { Badge } from "@/components/ui";
import { requireUser } from "@/lib/auth/dal";
import { getPromotedProducts } from "@/lib/data/analytics";
import { listTests } from "@/lib/data/lab";
import { formatDate, isUuid } from "@/lib/utils";
import { NewTestForm } from "./new-test-form";

export const metadata: Metadata = { title: "Laboratório" };

export default async function LabPage({ searchParams }: PageProps<"/laboratorio">) {
  const user = await requireUser();
  const sp = await searchParams;
  const produto = Array.isArray(sp.produto) ? sp.produto[0] : sp.produto;
  const [tests, products] = await Promise.all([listTests(user.id), getPromotedProducts(user.id)]);

  return (
    <>
      <PageHeader
        title="Laboratório"
        description="Compare variações de um criativo. Cada variação ganha seu próprio link rastreável, e você vê qual traz mais cliques e vendas."
      />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <section className="card p-5" aria-labelledby="testes">
          <h2 id="testes" className="font-semibold">
            Seus testes
          </h2>
          {tests.length ? (
            <ul className="mt-3 divide-y divide-line">
              {tests.map((t) => (
                <li key={t.id}>
                  <Link href={`/laboratorio/${t.id}`} className="flex items-center gap-3 py-3 hover:text-brand">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{t.name}</span>
                      <span className="block truncate text-xs text-muted">
                        {t.product?.name ?? "Produto removido"} · {formatDate(t.created_at)}
                      </span>
                    </span>
                    <Badge className={t.status === "running" ? "border-brand/40 text-brand" : undefined}>{t.status === "running" ? "Em andamento" : "Encerrado"}</Badge>
                    <ChevronRight className="size-4 text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-4">
              <EmptyState icon={<FlaskConical className="size-6" />} title="Nenhum teste ainda" description="Crie o primeiro ao lado: escolha um produto e escreva de 2 a 4 variações." />
            </div>
          )}
        </section>

        <section className="card p-5" aria-labelledby="novo-teste">
          <h2 id="novo-teste" className="mb-3 font-semibold">
            Novo teste
          </h2>
          {products.length ? (
            <NewTestForm products={products} defaultProductId={isUuid(produto) && products.some((p) => p.id === produto) ? produto : undefined} />
          ) : (
            <p className="text-sm text-amber-200">
              Salve seu link de afiliado em um produto do{" "}
              <Link href="/marketplace" className="underline">
                Marketplace
              </Link>{" "}
              para testar criativos dele.
            </p>
          )}
        </section>
      </div>
    </>
  );
}
