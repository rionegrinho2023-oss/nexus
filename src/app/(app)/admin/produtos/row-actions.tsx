"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Trash2 } from "lucide-react";
import { ConfirmButton } from "@/components/app/confirm-button";
import { deleteProductAction, setProductPublishedAction } from "../catalog-actions";

export function PublishToggle({ id, name, published }: { id: string; name: string; published: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const label = published ? `Despublicar ${name}` : `Publicar ${name}`;
  return (
    <span className="inline-flex flex-col items-end">
      <button
        type="button"
        disabled={pending}
        aria-label={label}
        title={label}
        onClick={() =>
          start(async () => {
            const res = await setProductPublishedAction(id, !published);
            setError(res.error);
          })
        }
        className="grid size-9 place-items-center rounded-lg text-muted hover:bg-white/5 hover:text-ink disabled:opacity-50"
      >
        {published ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
      {error && <span className="text-[11px] text-danger">{error}</span>}
    </span>
  );
}

export function DeleteProductButton({ id, name, redirectTo }: { id: string; name: string; redirectTo?: string }) {
  const router = useRouter();
  return (
    <ConfirmButton
      trigger={<Trash2 className="size-4" />}
      triggerLabel={`Excluir ${name}`}
      triggerClassName="grid size-9 place-items-center rounded-lg text-muted hover:bg-danger/10 hover:text-danger"
      title="Excluir produto?"
      description={
        <>
          <strong className="text-ink">{name}</strong> será apagado junto com os vídeos, materiais, favoritos e links de afiliado dos usuários. Isso não pode ser desfeito. Para só esconder, despublique.
        </>
      }
      confirmLabel="Excluir"
      onConfirm={async () => {
        const res = await deleteProductAction(id);
        if (!res.error && redirectTo) router.push(redirectTo);
        return res;
      }}
    />
  );
}
