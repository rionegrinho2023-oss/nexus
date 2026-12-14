"use client";

import { useActionState } from "react";
import { Trash2 } from "lucide-react";
import { Alert, Field, SubmitButton } from "@/components/ui/form";
import { ConfirmButton } from "@/components/app/confirm-button";
import { CopyButton } from "@/components/catalog/copy-button";
import type { FormState } from "@/lib/validation/auth";
import { deleteAffiliateLinkAction, saveAffiliateLinkAction } from "../../marketplace/actions";

export function AffiliateLinkForm({ productId, currentUrl }: { productId: string; currentUrl: string | null }) {
  const [state, action] = useActionState<FormState, FormData>(saveAffiliateLinkAction.bind(null, productId), {});
  return (
    <div className="grid gap-3">
      <form action={action} className="grid gap-3" noValidate>
        {state.error && <Alert>{state.error}</Alert>}
        {state.ok && <Alert tone="success">{state.message}</Alert>}
        <Field
          key={currentUrl ?? "novo"}
          label="Seu link de afiliado"
          name="url"
          type="url"
          inputMode="url"
          defaultValue={currentUrl ?? ""}
          placeholder="https://..."
          hint="O link que a plataforma te deu. Só você vê."
          errors={state.fieldErrors?.url}
        />
        <SubmitButton className="sm:w-fit" pendingLabel="Salvando...">
          {currentUrl ? "Atualizar link" : "Salvar link"}
        </SubmitButton>
      </form>
      {currentUrl && (
        <div className="flex flex-wrap items-center gap-2">
          <CopyButton value={currentUrl} label="Copiar meu link" />
          <ConfirmButton
            trigger={
              <>
                <Trash2 className="size-4" /> Remover
              </>
            }
            triggerLabel="Remover meu link de afiliado"
            triggerClassName="inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm text-muted hover:bg-danger/10 hover:text-danger"
            title="Remover seu link?"
            description="O link salvo para este produto será apagado. Você pode salvar outro depois."
            confirmLabel="Remover"
            onConfirm={() => deleteAffiliateLinkAction(productId)}
          />
        </div>
      )}
    </div>
  );
}
