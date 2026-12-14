import Link from "next/link";
import { Download, ExternalLink, Play } from "lucide-react";
import { DemoBadge } from "@/components/ui";
import { formatDuration, cn } from "@/lib/utils";

type Video = {
  id: string;
  title: string;
  description: string | null;
  duration_seconds: number | null;
  format: string | null;
  style: string | null;
  video_url: string | null;
  thumbnail_url: string | null;
  is_downloadable: boolean;
};

const FORMAT_LABEL: Record<string, string> = { vertical: "Vertical 9:16", horizontal: "Horizontal 16:9", quadrado: "Quadrado 1:1" };

export function VideoCard({ video, product }: { video: Video; product?: { name: string; slug: string; is_demo?: boolean } | null }) {
  const duration = formatDuration(video.duration_seconds);
  return (
    <article className="card flex flex-col overflow-hidden">
      <div className={cn("relative grid place-items-center bg-[radial-gradient(70%_70%_at_50%_35%,#2a2a2d,#101011_70%)]", "aspect-video")}>
        {video.thumbnail_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- capa externa cadastrada pelo admin
          <img src={video.thumbnail_url} alt="" loading="lazy" referrerPolicy="no-referrer" className="absolute inset-0 size-full object-cover" />
        ) : (
          <Play className="size-10 text-ink/70" aria-hidden />
        )}
        {duration && <span className="absolute bottom-2 right-2 rounded bg-black/75 px-1.5 py-0.5 text-xs">{duration}</span>}
        {product?.is_demo && <DemoBadge className="absolute left-2 top-2" />}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-semibold leading-snug">{video.title}</h3>
        {product && (
          <Link href={`/produtos/${product.slug}`} className="mt-0.5 text-xs text-brand-300 hover:text-brand">
            {product.name}
          </Link>
        )}
        <p className="mt-1 text-xs text-muted">{[video.format && FORMAT_LABEL[video.format], video.style].filter(Boolean).join(" · ")}</p>
        {video.description && <p className="mt-2 line-clamp-2 text-sm text-muted">{video.description}</p>}
        {video.video_url && (
          <div className="mt-auto flex flex-wrap gap-2 pt-4">
            <a
              href={video.video_url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex items-center gap-1.5 rounded-full border border-line-strong px-3 py-1.5 text-xs font-semibold hover:border-brand/50"
            >
              <ExternalLink className="size-3.5" /> Assistir
            </a>
            {video.is_downloadable && (
              <a
                href={video.video_url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                download
                className="inline-flex items-center gap-1.5 rounded-full bg-brand/15 px-3 py-1.5 text-xs font-semibold text-brand-300 hover:bg-brand/25"
              >
                <Download className="size-3.5" /> Baixar
              </a>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
