"use client";

import { useActionState } from "react";
import { Alert, Field, SelectField, SubmitButton } from "@/components/ui/form";
import type { FormState } from "@/lib/validation/auth";
import { recordSaleAction } from "./actions";

export function SaleForm({
  products,
  today,
  creatives,
  fixedProductId,
}: {
  products: { id: string; name: string }[];
  today: string;
  creatives?: { id: string; title: string }[];
  fixedProductId?: string;
}) {
  const [state, action] = useActionState<FormState, FormData>(recordSaleAction, {});
  return (
    <form action={action} className="grid gap-3" noValidate>
      {state.error && <Alert>{state.error}</Alert>}
      {state.ok && <Alert tone="success">{state.message}</Alert>}
      {fixedProductId ? (
        <input type="hidden" name="productId" value={fixedProductId} />
      ) : (
        <SelectField label="Produto" name="productId" defaultValue="" errors={state.fieldErrors?.productId}>
          <option value="" disabled>
            Escolha...
          </option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </SelectField>
      )}
      {creatives && (
        <SelectField label="Variação" name="creativeId" defaultValue="" errors={state.fieldErrors?.creativeId}>
          <option value="" disabled>
            Escolha...
          </option>
          {creatives.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </SelectField>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Quantidade" name="quantity" type="number" min={1} max={1000} defaultValue="1" errors={state.fieldErrors?.quantity} />
        <Field label="Comissão total (R$)" name="value" inputMode="decimal" placeholder="47,90" errors={state.fieldErrors?.value} />
      </div>
      <Field label="Data da venda" name="date" type="date" defaultValue={today} max={today} errors={state.fieldErrors?.date} />
      <SubmitButton pendingLabel="Registrando...">Registrar venda</SubmitButton>
    </form>
  );
}
