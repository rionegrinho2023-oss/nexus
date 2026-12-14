import Link from "next/link";
import { ExternalLink, Lightbulb, MousePointerClick, ShoppingBag, Sparkles, Wand2 } from "lucide-react";
import { buttonClasses } from "@/components/ui";
import type { ViralVideo } from "@/lib/data/viral";
import { formatBRL } from "@/lib/utils";
import { showClicks } from "@/lib/viral/metrics";
import { MetricsCards } from "./metrics-cards";
import { CopyLinkButton } from "./copy-link-button";
import { TikTokPlayer } from "./tiktok-player";

export function ViralCard({ video, showProductLink = true, isAdmin = false }: { video: ViralVideo; showProductLink?: boolean; isAdmin?: boolean }) {
  return (
    <article className="card flex flex-col gap-3 p-3">
      <TikTokPlayer videoId={video.tiktok_video_id} title={video.title} thumbnailUrl={video.thumbnail_url} />
      <div className="grid gap-1 px-1">
        {video.made_with_ai && (
          <span className="inline-flex w-fit items-center gap-1 rounded-full border border-brand/40 bg-brand/10 px-2 py-0.5 text-[11px] font-medium text-brand">
            <Sparkles className="size-3" /> Feito com IA
          </span>
        )}
        <h3 className="font-semibold leading-snug">{video.title}</h3>
        <p className="text-xs text-muted">
          @{video.author_handle}
          {video.category ? ` · ${video.category.name}` : ""}
        </p>
        <MetricsCards metrics={video.metrics} compact />
        {showClicks(video.clicks, isAdmin) && (
          <p className="inline-flex items-center gap-1 text-xs text-ink-soft">
            <MousePointerClick className="size-3.5 text-brand" />
            {video.clicks === 1 ? "1 pessoa clicou" : `${video.clicks} pessoas clicaram`} na loja pelo NEXUS em 30 dias
            {isAdmin && video.clicks === 0 && <span className="text-muted"> (só você vê)</span>}
          </p>
        )}
        {video.notes && <p className="mt-1 text-sm text-ink-soft">{video.notes}</p>}
        {video.product && (
          <p className="mt-1 text-xs text-muted">
            Produto: <span className="text-ink-soft">{video.product.name}</span>
            {video.product.commission_cents != null && <> · comissão {formatBRL(video.product.commission_cents)}</>}
          </p>
        )}
      </div>
      <div className="mt-auto grid grid-cols-2 gap-2 px-1">
        <Link href={`/vitrine/${video.id}#insight`} className={buttonClasses("secondary", "sm")}>
          <Lightbulb className="size-4" /> Insight viral
        </Link>
        <Link href={`/vitrine/${video.id}#roteiros`} className={buttonClasses("secondary", "sm")}>
          <Wand2 className="size-4" /> Multiplicar roteiros
        </Link>
      </div>
      <div className="flex flex-wrap gap-2 px-1 pb-1">
        {video.hasShopLink && (
          <a href={`/vitrine/ir/${video.id}`} target="_blank" rel="noopener noreferrer" className={buttonClasses("primary", "sm")}>
            <ShoppingBag className="size-4" /> Ver na loja
          </a>
        )}
        {video.product && showProductLink && (
          <Link href={`/produtos/${video.product.slug}`} className={buttonClasses("secondary", "sm")}>
            Pegar meu link
          </Link>
        )}
        <a href={video.tiktokUrl} target="_blank" rel="noopener noreferrer" className={buttonClasses("ghost", "sm")}>
          <ExternalLink className="size-4" /> TikTok
        </a>
        <CopyLinkButton value={video.tiktokUrl} />
      </div>
    </article>
  );
}
