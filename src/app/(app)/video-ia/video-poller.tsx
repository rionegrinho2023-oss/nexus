"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { refreshVideosAction } from "./actions";

/** Enquanto houver vídeo em produção, confere a cada 10 s e atualiza a lista quando algum termina. */
export function VideoPoller({ pending }: { pending: number }) {
  const router = useRouter();
  const last = useRef(pending);

  useEffect(() => {
    last.current = pending;
    if (pending === 0) return;
    let stopped = false;
    const timer = setInterval(async () => {
      if (stopped || document.hidden) return;
      try {
        const res = await refreshVideosAction();
        if (res.pending !== last.current) {
          last.current = res.pending;
          router.refresh();
        }
        if (res.pending === 0) clearInterval(timer);
      } catch {
        // Sem conexão: tenta de novo no próximo ciclo.
      }
    }, 10_000);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [pending, router]);

  return null;
}
