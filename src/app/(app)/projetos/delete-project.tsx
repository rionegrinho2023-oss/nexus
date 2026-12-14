"use client";

import { Trash2 } from "lucide-react";
import { ConfirmButton } from "@/components/app/confirm-button";
import { deleteProjectAction } from "./actions";

export function DeleteProject({ id, name }: { id: string; name: string }) {
  return (
    <ConfirmButton
      trigger={<Trash2 className="size-4" />}
      triggerLabel={`Excluir projeto ${name}`}
      triggerClassName="grid size-9 place-items-center rounded-lg text-muted hover:bg-danger/10 hover:text-danger"
      title="Excluir projeto?"
      description={
        <>
          O projeto <strong className="text-ink">{name}</strong> será excluído. As campanhas ligadas a ele continuam, mas ficam sem projeto. Isso não pode ser desfeito.
        </>
      }
      confirmLabel="Excluir"
      onConfirm={() => deleteProjectAction(id)}
    />
  );
}
