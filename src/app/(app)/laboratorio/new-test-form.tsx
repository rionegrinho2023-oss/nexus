"use client";

import { useActionState, useState } from "react";
import { Plus } from "lucide-react";
import { Alert, Field, SelectField, SubmitButton, TextArea } from "@/components/ui/form";
import type { FormState } from "@/lib/validation/auth";
import { createTestAction } from "./actions";

export function NewTestForm({ products, defaultProductId }: { products: { id: string; name: string }[]; defaultProductId?: string }) {
  const [state, action] = useActionState<FormState, FormData>(createTestAction, {});
  const [count, setCount] = useState(2);
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-4" noValidate>
      {state.error && <Alert>{state.error}</Alert>}
      <div className="grid gap-3 sm:grid-cols-2">
        <SelectField label="Produto" name="productId" defaultValue={defaultProductId ?? ""} errors={e.productId}>
          <option value="" disabled>
            Escolha...
          </option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </SelectField>
        <Field label="Nome do teste" name="name" maxLength={120} placeholder="Ex.: Chamada do Reels" errors={e.name} />
      </div>
      {Array.from({ length: count }, (_, i) => (
        <fieldset key={i} className="grid gap-3 rounded-xl border border-line p-4">
          <legend className="px-1 text-sm font-semibold">Variação {String.fromCharCode(65 + i)}</legend>
          <Field label="Título" name={`v${i}_title`} maxLength={160} placeholder="Ex.: Foco no preço" errors={e[`v${i}_title`]} />
          <TextArea label="Texto (opcional)" name={`v${i}_body`} rows={3} maxLength={5000} errors={e[`v${i}_body`]} />
        </fieldset>
      ))}
      <div className="flex flex-wrap gap-2">
        {count < 4 && (
          <button type="button" onClick={() => setCount((c) => Math.min(c + 1, 4))} className="inline-flex h-10 items-center gap-1 rounded-full border border-line px-4 text-sm text-muted hover:text-ink">
            <Plus className="size-4" /> Adicionar variação
          </button>
        )}
        <SubmitButton pendingLabel="Criando...">Criar teste</SubmitButton>
      </div>
    </form>
  );
}
