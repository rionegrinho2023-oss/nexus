"use client";

import { Trash2 } from "lucide-react";
import { ConfirmButton } from "@/components/app/confirm-button";
import { deleteGenerationAction } from "./actions";

export function DeleteGenerationButton({ id }: { id: string }) {
  return (
    <ConfirmButton
      trigger={<Trash2 className="size-4" />}
      triggerLabel="Apagar do histórico"
      triggerClassName="grid size-9 place-items-center rounded-lg text-muted hover:bg-danger/10 hover:text-danger"
      title="Apagar do histórico?"
      description="Esse texto gerado será apagado. Não dá para desfazer."
      confirmLabel="Apagar"
      onConfirm={() => deleteGenerationAction(id)}
    />
  );
}
