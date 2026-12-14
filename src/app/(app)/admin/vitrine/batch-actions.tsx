"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { buttonClasses } from "@/components/ui";
import { Alert } from "@/components/ui/form";
import type { FormState } from "@/lib/validation/auth";
import { createMissingProductsAction, publishViralBatchAction } from "./actions";

const BATCH_FORM_ID = "vitrine-lote";

function Submit({ children, variant = "primary" }: { children: React.ReactNode; variant?: "primary" | "secondary" }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={buttonClasses(variant, "sm")}>
      {pending && <Loader2 className="size-4 animate-spin" />} {children}
    </button>
  );
}

function toggleAll(checked: boolean) {
  document.querySelectorAll<HTMLInputElement>(`input[form="${BATCH_FORM_ID}"][name="ids"]`).forEach((el) => {
    el.checked = checked;
  });
}

/** Barra acima da tabela: publicar marcados (vídeo + produto) e mandar vídeos sem produto para o marketplace. */
export function BatchActions() {
  const [pub, publishAction] = useActionState<FormState, FormData>(publishViralBatchAction, {});
  const [sync, syncAction] = useActionState<FormState>(createMissingProductsAction, {});
  const state = pub.message || pub.error ? pub : sync;
  return (
    <div className="mt-6 grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-sm text-ink-soft">
          <input type="checkbox" className="size-4 accent-brand" onChange={(e) => toggleAll(e.currentTarget.checked)} /> Marcar todos da página
        </label>
        <form id={BATCH_FORM_ID} action={publishAction}>
          <Submit>Publicar marcados (vídeo + produto)</Submit>
        </form>
        <form action={syncAction}>
          <Submit variant="secondary">Mandar vídeos sem produto para o marketplace</Submit>
        </form>
      </div>
      <p className="text-xs text-muted">Produto sem preço ou sem comissão fica em rascunho até você preencher. Nada é publicado com número inventado.</p>
      {state.error && <Alert>{state.error}</Alert>}
      {state.message && <Alert tone="success">{state.message}</Alert>}
    </div>
  );
}
