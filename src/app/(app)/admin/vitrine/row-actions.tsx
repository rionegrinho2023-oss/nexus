"use client";

import { useState, useTransition } from "react";
import { Eye, EyeOff, Trash2 } from "lucide-react";
import { ConfirmButton } from "@/components/app/confirm-button";
import { deleteViralVideoAction, setViralPublishedAction } from "./actions";

export function ViralPublishToggle({ id, title, published }: { id: string; title: string; published: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const label = published ? `Despublicar ${title}` : `Publicar ${title}`;
  return (
    <span className="inline-flex flex-col items-end">
      <button
        type="button"
        disabled={pending}
        aria-label={label}
        title={label}
        onClick={() => start(async () => setError((await setViralPublishedAction(id, !published)).error))}
        className="grid size-9 place-items-center rounded-lg text-muted hover:bg-white/5 hover:text-ink disabled:opacity-50"
      >
        {published ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
      {error && <span className="text-[11px] text-danger">{error}</span>}
    </span>
  );
}

export function DeleteViralButton({ id, title }: { id: string; title: string }) {
  return (
    <ConfirmButton
      trigger={<Trash2 className="size-4" />}
      triggerLabel={`Excluir ${title}`}
      triggerClassName="grid size-9 place-items-center rounded-lg text-muted hover:bg-danger/10 hover:text-danger"
      title="Tirar o vídeo da vitrine?"
      description={
        <>
          <strong className="text-ink">{title}</strong> sai da vitrine junto com a contagem de cliques. O vídeo continua no TikTok. Para só esconder, despublique.
        </>
      }
      confirmLabel="Excluir"
      onConfirm={() => deleteViralVideoAction(id)}
    />
  );
}
