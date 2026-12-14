"use client";

import { useState } from "react";
import { Play } from "lucide-react";
import { tiktokPlayerUrl } from "@/lib/viral/tiktok";

/**
 * Player oficial do TikTok, carregado só quando a pessoa clica em Assistir
 * (a página não abre dezenas de players do TikTok de uma vez).
 */
export function TikTokPlayer({ videoId, title, thumbnailUrl }: { videoId: string; title: string; thumbnailUrl?: string | null }) {
  const [open, setOpen] = useState(false);
  const [thumbOk, setThumbOk] = useState(true);
  const poster = thumbOk && thumbnailUrl?.startsWith("https://") ? thumbnailUrl : null;
  return (
    <div className="relative aspect-[9/16] w-full overflow-hidden rounded-xl bg-black">
      {open ? (
        <iframe
          src={tiktokPlayerUrl(videoId)}
          title={`Vídeo do TikTok: ${title}`}
          className="absolute inset-0 size-full"
          allow="encrypted-media; fullscreen; picture-in-picture"
          referrerPolicy="strict-origin-when-cross-origin"
          sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"
        />
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={`Assistir ${title}`}
          className="absolute inset-0 grid place-items-center bg-gradient-to-b from-surface-2 to-black text-ink-soft hover:text-ink"
        >
          {poster && (
            // Capa do oEmbed do TikTok. Se o link da capa expirar, volta o fundo padrão.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={poster}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setThumbOk(false)}
              className="absolute inset-0 size-full object-cover opacity-80"
            />
          )}
          <span className="relative grid justify-items-center gap-2">
            <span className="grid size-14 place-items-center rounded-full bg-brand text-white">
              <Play className="size-6" />
            </span>
            <span className="text-sm font-medium">Assistir</span>
          </span>
        </button>
      )}
    </div>
  );
}
