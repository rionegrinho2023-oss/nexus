import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { z } from "zod";
import { Alert } from "@/components/ui/form";
import { PageHeader } from "@/components/app/page-header";
import { Pager } from "@/components/catalog/pager";
import { listCategoriesForAdmin } from "@/lib/data/admin-catalog";
import { PAGE_SIZE } from "@/lib/data/catalog";
import { listProductOptionsForAdmin, listViralVideosForAdmin } from "@/lib/data/viral";
import { firstParams } from "@/lib/validation/catalog";
import { formatDate } from "@/lib/utils";
import { hasMetrics, metricsCaption } from "@/lib/viral/metrics";
import { DeleteViralButton, ViralPublishToggle } from "./row-actions";
import { BatchActions } from "./batch-actions";
import { BulkImportForm } from "./bulk-import-form";
import { ViralVideoForm } from "./viral-form";

export const metadata: Metadata = { title: "Vitrine viral · Admin", robots: { index: false, follow: false } };

const BATCH_FORM = "vitrine-lote";

const paramsSchema = z.object({ pagina: z.coerce.number().int().min(1).max(10000).catch(1).default(1) });

export default async function AdminViralPage({ searchParams }: PageProps<"/admin/vitrine">) {
  const { pagina } = paramsSchema.parse(firstParams(await searchParams));
  const [{ videos, total, failed }, products, { categories }] = await Promise.all([
    listViralVideosForAdmin(pagina),
    listProductOptionsForAdmin(),
    listCategoriesForAdmin(),
  ]);

  return (
    <>
      <PageHeader title="Vitrine viral" description="Escolha vídeos do TikTok que estão vendendo e ligue cada um a um produto e ao link da loja." />
      <div className="grid gap-6">
        <BulkImportForm />
        <ViralVideoForm products={products} categories={categories} />
      </div>

      <BatchActions />
      {failed && <div className="mt-6"><Alert>Não foi possível carregar a vitrine.</Alert></div>}
      <div className="card mt-3 overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-line text-xs uppercase tracking-wider text-muted">
            <tr>
              <th scope="col" className="w-10 px-4 py-3 font-medium"><span className="sr-only">Marcar</span></th>
              <th scope="col" className="px-4 py-3 font-medium">Vídeo</th>
              <th scope="col" className="px-4 py-3 font-medium">Produto</th>
              <th scope="col" className="px-4 py-3 font-medium">Cliques (30 dias)</th>
              <th scope="col" className="px-4 py-3 font-medium">Situação</th>
              <th scope="col" className="px-4 py-3 font-medium"><span className="sr-only">Ações</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {videos.map((v) => (
              <tr key={v.id}>
                <td className="px-4 py-3 align-top">
                  <input type="checkbox" name="ids" value={v.id} form={BATCH_FORM} aria-label={`Marcar ${v.title}`} className="size-4 accent-brand" />
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium">{v.title}</p>
                  <a href={v.tiktokUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-muted hover:text-brand">
                    @{v.author_handle} <ExternalLink className="size-3" />
                  </a>
                  <p className="text-xs text-muted">
                    {v.category?.name ?? "Sem categoria"} · {formatDate(v.created_at)} · {v.shop_url ? "com link da loja" : "sem link da loja"}
                  </p>
                  <p className="text-xs text-muted">
                    {hasMetrics(v.metrics) ? `Métricas: ${metricsCaption(v.metrics)}` : "Sem métricas reais"} ·{" "}
                    <Link href={`/admin/vitrine/${v.id}`} className="text-brand hover:underline">
                      Editar métricas e transcrição
                    </Link>
                  </p>
                </td>
                <td className="px-4 py-3">
                  {v.product ? (
                    <>
                      <Link href={`/admin/produtos/${v.product.id}`} className="hover:text-brand">{v.product.name}</Link>
                      {v.product.commission_cents == null && <p className="text-xs text-warning">Revisar: falta preço e comissão</p>}
                    </>
                  ) : (
                    <span className="text-muted">Nenhum</span>
                  )}
                </td>
                <td className="px-4 py-3">{v.clicks}</td>
                <td className="px-4 py-3">
                  <span className={v.is_published ? "rounded-full bg-success/15 px-2 py-0.5 text-xs text-success" : "rounded-full bg-white/5 px-2 py-0.5 text-xs text-muted"}>
                    {v.is_published ? "Publicado" : "Rascunho"}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <ViralPublishToggle id={v.id} title={v.title} published={v.is_published} />
                    <DeleteViralButton id={v.id} title={v.title} />
                  </div>
                </td>
              </tr>
            ))}
            {!videos.length && !failed && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted">
                  Nenhum vídeo na vitrine ainda. Adicione o primeiro acima.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pager basePath="/admin/vitrine" params={{}} page={pagina} total={total} pageSize={PAGE_SIZE} />
    </>
  );
}
