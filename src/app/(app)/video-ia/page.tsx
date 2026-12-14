import type { Metadata } from "next";
import { Download, Film, History } from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/app/page-header";
import { AiNeedsPlan } from "@/components/ai/ai-notice";
import { Badge } from "@/components/ui/badge";
import { isCurrentUserAdmin, requireUser } from "@/lib/auth/dal";
import { getEntitlements } from "@/lib/billing/access";
import { getVideoBalance, listVideoProductOptions, listVideos } from "@/lib/data/video";
import { firstParams } from "@/lib/validation/catalog";
import { formatDateTime, isUuid } from "@/lib/utils";
import { isVideoConfigured } from "@/lib/video/provider";
import { VideoForm } from "./video-form";
import { VideoPoller } from "./video-poller";

export const metadata: Metadata = { title: "Vídeo IA" };

const STATUS = {
  queued: { label: "Na fila", className: "" },
  processing: { label: "Gerando", className: "" },
  done: { label: "Pronto", className: "border-success/40 bg-success/10 text-success" },
  failed: { label: "Falhou (vídeo devolvido ao saldo)", className: "border-danger/40 bg-danger/10 text-danger" },
} as const;

export default async function VideoIaPage({ searchParams }: PageProps<"/video-ia">) {
  const user = await requireUser();
  const sp = firstParams(await searchParams);
  const [products, { videos, failed }, balance, ent, isAdmin] = await Promise.all([
    listVideoProductOptions(),
    listVideos(user.id),
    getVideoBalance(user.id),
    getEntitlements(),
    isCurrentUserAdmin(),
  ]);
  const configured = isVideoConfigured();
  const allowed = Boolean(ent?.canUseAi);
  const pending = videos.filter((v) => v.status === "queued" || v.status === "processing").length;
  const preselect = typeof sp.produto === "string" && isUuid(sp.produto) && products.some((p) => p.id === sp.produto) ? sp.produto : undefined;

  return (
    <>
      <PageHeader
        title="Vídeo IA"
        description="A IA transforma a foto do produto num vídeo curto para anúncio. Cada vídeo usa 1 do seu saldo."
        actions={
          <p className="text-xs text-muted">
            Saldo: <span className="font-medium text-ink">{balance}</span> vídeo(s)
          </p>
        }
      />
      {!configured && (
        <div role="status" className="mb-4 rounded-2xl border border-brand/30 bg-brand/10 p-4 text-sm">
          <p className="font-medium">O vídeo de IA ainda não está ligado.</p>
          <p className="mt-1 text-ink-soft">
            {isAdmin
              ? "Preencha VIDEO_API_KEY, VIDEO_MODEL e SUPABASE_SERVICE_ROLE_KEY no .env.local do servidor e reinicie o app. Veja o README."
              : "O administrador da plataforma precisa configurar o serviço de vídeo."}
          </p>
        </div>
      )}
      {configured && !allowed && <AiNeedsPlan />}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_1fr]">
        <VideoForm products={products} disabled={!configured || !allowed} defaultProductId={preselect} />

        <section aria-labelledby="videos">
          <h2 id="videos" className="flex items-center gap-2 text-lg font-semibold">
            <History className="size-5 text-brand" /> Seus vídeos
          </h2>
          <VideoPoller pending={pending} />
          {pending > 0 && <p className="mt-2 text-sm text-muted">Gerando {pending} vídeo(s). A lista se atualiza sozinha; pode sair da página.</p>}
          {failed && <p className="mt-2 text-sm text-danger">Não foi possível carregar seus vídeos.</p>}
          {!failed && videos.length === 0 && <p className="mt-2 text-sm text-muted">Os vídeos que você gerar aparecem aqui.</p>}
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {videos.map((v) => {
              const st = STATUS[v.status];
              return (
                <li key={v.id} className="card overflow-hidden">
                  {v.status === "done" && v.url ? (
                    <video src={v.url} controls playsInline preload="metadata" className="aspect-[9/16] max-h-96 w-full bg-black object-contain" />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={v.image_url} alt="" className="aspect-[9/16] max-h-96 w-full bg-surface-2 object-contain opacity-60" />
                  )}
                  <div className="grid gap-2 p-4 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <Badge className={st.className}>{st.label}</Badge>
                      <span className="text-xs text-muted">
                        {v.duration_seconds}s · {formatDateTime(v.created_at)}
                      </span>
                    </div>
                    {v.product && (
                      <Link href={`/produtos/${v.product.slug}`} className="truncate font-medium hover:text-brand">
                        {v.product.name}
                      </Link>
                    )}
                    <p className="line-clamp-2 text-ink-soft">{v.prompt}</p>
                    {v.status === "failed" && v.error_message && <p className="text-xs text-danger">{v.error_message}</p>}
                    {v.status === "done" && v.url && (
                      <a href={v.url} download={`nexus-video-${v.id.slice(0, 8)}.mp4`} className="inline-flex items-center gap-1 font-medium text-brand hover:underline">
                        <Download className="size-4" /> Baixar MP4
                      </a>
                    )}
                    {v.status === "done" && !v.url && <p className="text-xs text-muted">Link indisponível agora. Recarregue a página.</p>}
                  </div>
                </li>
              );
            })}
          </ul>
          {videos.length > 0 && (
            <p className="mt-4 flex items-center gap-1 text-xs text-muted">
              <Film className="size-3.5" /> Os links de download valem por 1 hora; recarregue a página para gerar novos.
            </p>
          )}
        </section>
      </div>
    </>
  );
}
