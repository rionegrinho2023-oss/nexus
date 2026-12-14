"use client";

import { Trash2 } from "lucide-react";
import { ConfirmButton } from "@/components/app/confirm-button";
import { deleteSaleAction } from "./actions";

export function DeleteSaleButton({ id }: { id: number }) {
  return (
    <ConfirmButton
      trigger={<Trash2 className="size-4" />}
      triggerLabel="Apagar venda registrada"
      triggerClassName="grid size-8 place-items-center rounded-full text-muted hover:bg-danger/10 hover:text-danger"
      title="Apagar esta venda?"
      description="O registro sai do Analytics. Isso não muda nada na plataforma onde a venda aconteceu."
      confirmLabel="Apagar"
      onConfirm={() => deleteSaleAction(id)}
    />
  );
}
