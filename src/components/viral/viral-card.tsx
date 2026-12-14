import Link from "next/link";
import { ExternalLink, MousePointerClick, ShoppingBag } from "lucide-react";
import { buttonClasses } from "@/components/ui";
import type { ViralVideo } from "@/lib/data/viral";
import { formatBRL } from "@/lib/utils";
import { CopyLinkButton } from "./copy-link-button";
import { TikTokPlayer } from "./tiktok-player";

export function ViralCard({ video, showProductLink = true }: { video: ViralVideo; showProductLink?: boolean }) {
  return (
    <article className="card flex flex-col gap-3 p-3">
      <TikTokPlayer videoId={video.tiktok_video_id} title={video.title} />
      <div className="grid gap-1 px-1">
        <h3 className="font-semibold leading-snug">{video.title}</h3>
        <p className="text-xs text-muted">
          @{video.author_handle}
          {video.category ? ` · ${video.category.name}` : ""}
        </p>
        <p className="inline-flex items-center gap-1 text-xs text-ink-soft">
          <MousePointerClick className="size-3.5 text-brand" />
          {video.clicks === 1 ? "1 pessoa clicou" : `${video.clicks} pessoas clicaram`} na loja em 30 dias
        </p>
        {video.notes && <p className="mt-1 text-sm text-ink-soft">{video.notes}</p>}
        {video.product && (
          <p className="mt-1 text-xs text-muted">
            Produto: <span className="text-ink-soft">{video.product.name}</span> · comissão {formatBRL(video.product.commission_cents)}
          </p>
        )}
      </div>
      <div className="mt-auto flex flex-wrap gap-2 px-1 pb-1">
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
