import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ExternalLink, FileText, Lightbulb, MousePointerClick, ShoppingBag, Wand2 } from "lucide-react";
import { buttonClasses } from "@/components/ui";
import { AiNotConfigured } from "@/components/ai/ai-notice";
import { LockedViralCard } from "@/components/viral/locked-card";
import { MetricsCards } from "@/components/viral/metrics-cards";
import { TikTokPlayer } from "@/components/viral/tiktok-player";
import { isAiConfigured } from "@/lib/ai/claude";
import { isCurrentUserAdmin, requireUser } from "@/lib/auth/dal";
import { getEntitlements } from "@/lib/billing/access";
import { listProductOptions } from "@/lib/data/ai";
import { getStoredViralInsight, getViralVideo, listFreeViralVideoIds } from "@/lib/data/viral";
import { getVideoBalance } from "@/lib/data/video";
import { formatBRL, isUuid } from "@/lib/utils";
import { showClicks } from "@/lib/viral/metrics";
import { InsightPanel, InsightView } from "./insight-panel";
import { ScriptsPanel } from "./scripts-panel";

export const metadata: Metadata = { title: "Vídeo viral" };

export default async function ViralVideoPage({ params }: PageProps<"/vitrine/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const video = await getViralVideo(id);
  if (!video) notFound();

  const [products, balance, insight, isAdmin, ent] = await Promise.all([
    listProductOptions(),
    getVideoBalance(user.id),
    getStoredViralInsight(video.id, video.updated_at),
    isCurrentUserAdmin(),
    getEntitlements(),
  ]);
  const configured = isAiConfigured();
  const allowed = Boolean(ent?.canUseAi);
  const aiOff = !configured;

  // Quem não assina só abre os achados liberados; o resto pede assinatura.
  if (!allowed && !(await listFreeViralVideoIds()).has(video.id)) {
    return (
      <>
        <Link href="/vitrine" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
          <ChevronLeft className="size-4" /> Vitrine viral
        </Link>
        <div className="mx-auto grid max-w-sm gap-4 text-center">
          <LockedViralCard />
          <p className="text-sm text-ink-soft">
            Este achado é para assinantes: vídeo, produto, link da loja, insight viral e roteiros prontos para gravar.
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      <Link href="/vitrine" className="mb-4 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ChevronLeft className="size-4" /> Vitrine viral
      </Link>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,320px)_1fr]">
        <aside className="grid content-start gap-3">
          <div className="card p-3">
            <TikTokPlayer videoId={video.tiktok_video_id} title={video.title} thumbnailUrl={video.thumbnail_url} />
          </div>
          <div className="flex flex-wrap gap-2">
            {video.hasShopLink && (
              <a href={`/vitrine/ir/${video.id}`} target="_blank" rel="noopener noreferrer" className={buttonClasses("primary", "sm")}>
                <ShoppingBag className="size-4" /> Ver na loja
              </a>
            )}
            {video.product && (
              <Link href={`/produtos/${video.product.slug}`} className={buttonClasses("secondary", "sm")}>
                Pegar meu link
              </Link>
            )}
            <a href={video.tiktokUrl} target="_blank" rel="noopener noreferrer" className={buttonClasses("ghost", "sm")}>
              <ExternalLink className="size-4" /> TikTok
            </a>
          </div>
          {isAdmin && (
            <Link href={`/admin/vitrine/${video.id}`} className="text-xs text-muted underline hover:text-ink">
              Editar métricas e transcrição (admin)
            </Link>
          )}
        </aside>

        <div className="grid content-start gap-6">
          <header className="grid gap-2">
            <h1 className="text-2xl font-bold leading-tight">{video.title}</h1>
            <p className="text-sm text-muted">
              @{video.author_handle}
              {video.category ? ` · ${video.category.name}` : ""}
            </p>
            {video.product && (
              <p className="text-sm text-muted">
                Produto: <span className="text-ink-soft">{video.product.name}</span>
            {video.product.commission_cents != null && <> · comissão {formatBRL(video.product.commission_cents)}</>}
              </p>
            )}
            {video.notes && <p className="text-sm text-ink-soft">{video.notes}</p>}
            {showClicks(video.clicks, isAdmin) && (
              <p className="inline-flex items-center gap-1 text-xs text-ink-soft">
                <MousePointerClick className="size-3.5 text-brand" />
                {video.clicks === 1 ? "1 pessoa clicou" : `${video.clicks} pessoas clicaram`} na loja pelo NEXUS em 30 dias
                {isAdmin && video.clicks === 0 && <span className="text-muted"> (só você vê)</span>}
              </p>
            )}
          </header>

          <MetricsCards metrics={video.metrics} />

          {!configured && <AiNotConfigured isAdmin={isAdmin} />}
          {configured && !allowed && (
            <div role="status" className="flex flex-col items-start gap-3 rounded-2xl border border-brand/30 bg-brand/10 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
              <p>
                <span className="font-medium">Sem assinatura, você vê o insight e gera 1 roteiro por vez.</span>{" "}
                <span className="text-ink-soft">Assinantes geram 3 ou 5 de uma vez e veem todos os achados da vitrine.</span>
              </p>
              <Link href="/assinatura" className={buttonClasses("primary", "sm", "shrink-0")}>
                Ver planos
              </Link>
            </div>
          )}

          <section id="insight" className="card scroll-mt-20 p-5" aria-labelledby="insight-title">
            <h2 id="insight-title" className="mb-4 flex items-center gap-2 text-lg font-semibold">
              <Lightbulb className="size-5 text-brand" /> Insight viral
            </h2>
            {insight ? <InsightView insight={insight} /> : <InsightPanel videoId={video.id} hasTranscript={Boolean(video.transcript)} disabled={aiOff} />}
          </section>

          <section id="roteiros" className="card scroll-mt-20 p-5" aria-labelledby="roteiros-title">
            <h2 id="roteiros-title" className="flex items-center gap-2 text-lg font-semibold">
              <Wand2 className="size-5 text-brand" /> Multiplicador de roteiros
            </h2>
            <p className="mb-4 mt-1 text-sm text-muted">Gere roteiros no estilo deste vídeo, cada um com gancho, texto pronto para falar e ordem das cenas.</p>
            <ScriptsPanel
              videoId={video.id}
              videoProduct={video.product ? { name: video.product.name, image_url: video.product.image_url } : null}
              products={products}
              balance={balance}
              disabled={aiOff}
              maxCount={allowed ? undefined : 1}
            />
          </section>

          {video.transcript && (
            <section className="card p-5" aria-labelledby="transcricao-title">
              <details>
                <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold" id="transcricao-title">
                  <FileText className="size-5 text-brand" /> Transcrição do vídeo
                </summary>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-ink-soft">{video.transcript}</p>
              </details>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
