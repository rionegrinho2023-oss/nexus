import Link from "next/link";
import { Lock } from "lucide-react";
import { buttonClasses } from "@/components/ui";

/** Cartão borrado da vitrine para quem não assina. Não mostra nada do vídeo (nem título). */
export function LockedViralCard() {
  return (
    <article className="card relative flex flex-col overflow-hidden p-3" aria-label="Vídeo para assinantes">
      <div aria-hidden className="grid gap-3 blur-sm">
        <div className="aspect-[9/16] w-full rounded-xl bg-gradient-to-br from-brand/30 via-surface-2 to-black" />
        <div className="h-4 w-3/4 rounded bg-white/10" />
        <div className="h-3 w-1/2 rounded bg-white/10" />
        <div className="grid grid-cols-2 gap-2">
          <div className="h-9 rounded-lg bg-white/10" />
          <div className="h-9 rounded-lg bg-white/10" />
        </div>
      </div>
      <div className="absolute inset-0 grid place-items-center bg-black/40 p-4 text-center">
        <div className="grid justify-items-center gap-2">
          <span className="grid size-10 place-items-center rounded-full bg-brand/20 text-brand">
            <Lock className="size-5" />
          </span>
          <p className="text-sm font-semibold">Achado para assinantes</p>
          <Link href="/assinatura" className={buttonClasses("primary", "sm")}>
            Assine para ver
          </Link>
        </div>
      </div>
    </article>
  );
}

/** Faixa acima da vitrine para quem não assina. */
export function ViralUpsell({ free, locked }: { free: number; locked: number }) {
  return (
    <div role="status" className="mb-4 flex flex-col items-start gap-3 rounded-2xl border border-brand/30 bg-brand/10 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
      <p>
        <span className="font-medium">Você está vendo {free === 1 ? "o achado mais novo" : `os ${free} achados mais novos`} da vitrine.</span>{" "}
        <span className="text-ink-soft">
          {locked > 0 ? `Assine para liberar ${locked === 1 ? "mais 1 vídeo" : `mais ${locked.toLocaleString("pt-BR")} vídeos`} com produto, link e roteiros prontos para gravar.` : "Assine para ver todos os achados com produto, link e roteiros prontos para gravar."}
        </span>
      </p>
      <Link href="/assinatura" className={buttonClasses("primary", "sm", "shrink-0")}>
        Ver planos
      </Link>
    </div>
  );
}
