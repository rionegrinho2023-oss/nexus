import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ExternalLink } from "lucide-react";
import { buttonClasses } from "@/components/ui";
import { Alert } from "@/components/ui/form";
import { PageHeader } from "@/components/app/page-header";
import { getProductForAdmin, listCategoriesForAdmin } from "@/lib/data/admin-catalog";
import { formatDuration, isUuid } from "@/lib/utils";
import { isAiConfigured } from "@/lib/ai/claude";
import { ProductForm } from "../product-form";
import { DeleteProductButton } from "../row-actions";
import { DeleteMediaButton, MaterialForm, VideoForm } from "./media-forms";

export const metadata: Metadata = { title: "Editar produto · Admin", robots: { index: false, follow: false } };

export default async function EditProductPage({ params, searchParams }: PageProps<"/admin/produtos/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [product, { categories }, sp] = await Promise.all([getProductForAdmin(id), listCategoriesForAdmin(), searchParams]);
  if (!product) notFound();

  return (
    <>
      <Link href="/admin/produtos" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ChevronLeft className="size-4" /> Produtos
      </Link>
      <PageHeader
        title={product.name}
        description={product.is_published ? "Publicado no marketplace." : "Rascunho: os usuários ainda não veem este produto."}
        actions={
          <>
            {product.is_published && (
              <Link href={`/produtos/${product.slug}`} className={buttonClasses("secondary", "sm")}>
                <ExternalLink className="size-4" /> Ver como afiliado
              </Link>
            )}
            <DeleteProductButton id={product.id} name={product.name} redirectTo="/admin/produtos" />
          </>
        }
      />
      {sp.criado && (
        <div className="mb-4">
          <Alert tone="success">Produto criado. Agora você pode adicionar vídeos e materiais.</Alert>
        </div>
      )}

      <section className="card p-5" aria-labelledby="dados">
        <h2 id="dados" className="mb-4 font-semibold">
          Dados do produto
        </h2>
        <ProductForm aiEnabled={isAiConfigured()} key={product.id} product={product} categories={categories} />
      </section>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <section className="card p-5" aria-labelledby="videos-admin">
          <h2 id="videos-admin" className="font-semibold">
            Vídeos <span className="text-muted">({product.videos.length})</span>
          </h2>
          {product.videos.length > 0 && (
            <ul className="mt-3 divide-y divide-line">
              {product.videos.map((v) => (
                <li key={v.id} className="flex items-center gap-3 py-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{v.title}</p>
                    <p className="text-xs text-muted">
                      {[v.format, formatDuration(v.duration_seconds), v.is_downloadable ? "download liberado" : null].filter(Boolean).join(" · ") || "—"}
                    </p>
                  </div>
                  {v.video_url && (
                    <a href={v.video_url} target="_blank" rel="noopener noreferrer nofollow" aria-label={`Abrir ${v.title}`} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-white/5 hover:text-ink">
                      <ExternalLink className="size-4" />
                    </a>
                  )}
                  <DeleteMediaButton kind="video" id={v.id} title={v.title} />
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 border-t border-line pt-4">
            <VideoForm productId={product.id} />
          </div>
        </section>

        <section className="card p-5" aria-labelledby="materiais-admin">
          <h2 id="materiais-admin" className="font-semibold">
            Materiais <span className="text-muted">({product.materials.length})</span>
          </h2>
          {product.materials.length > 0 && (
            <ul className="mt-3 divide-y divide-line">
              {product.materials.map((m) => (
                <li key={m.id} className="flex items-center gap-3 py-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{m.title}</p>
                    <p className="text-xs text-muted">{m.kind}</p>
                  </div>
                  {m.file_url && (
                    <a href={m.file_url} target="_blank" rel="noopener noreferrer nofollow" aria-label={`Abrir ${m.title}`} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-white/5 hover:text-ink">
                      <ExternalLink className="size-4" />
                    </a>
                  )}
                  <DeleteMediaButton kind="material" id={m.id} title={m.title} />
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 border-t border-line pt-4">
            <MaterialForm productId={product.id} />
          </div>
        </section>
      </div>
    </>
  );
}
