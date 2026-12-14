"use client";

import { useActionState } from "react";
import { Rocket } from "lucide-react";
import { Alert, Field, SelectField, SubmitButton, TextArea } from "@/components/ui/form";
import { CHANNELS, DURATIONS, GOALS } from "@/config/ai";
import type { FormState } from "@/lib/validation/auth";
import { createCampaignAction } from "./actions";

export function AutopilotForm({ products, disabled, defaultProductId }: { products: { id: string; name: string }[]; disabled: boolean; defaultProductId?: string }) {
  const [state, action] = useActionState<FormState, FormData>(createCampaignAction, {});
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="card grid gap-4 p-5" noValidate>
      {state.error && <Alert>{state.error}</Alert>}
      <fieldset disabled={disabled || products.length === 0} className="grid gap-4 disabled:opacity-60">
        <div className="grid gap-4 sm:grid-cols-3">
          <SelectField label="Produto" name="productId" defaultValue={defaultProductId ?? ""} errors={e.productId}>
            <option value="" disabled>
              {products.length ? "Escolha" : "Nenhum produto publicado"}
            </option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </SelectField>
          <SelectField label="Objetivo" name="goal" defaultValue="vendas" errors={e.goal}>
            {Object.entries(GOALS).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </SelectField>
          <SelectField label="Duração" name="days" defaultValue="7" errors={e.days}>
            {DURATIONS.map((d) => (
              <option key={d} value={d}>
                {d} dias
              </option>
            ))}
          </SelectField>
        </div>
        <fieldset>
          <legend className="text-sm font-medium">Canais</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {CHANNELS.map((c) => (
              <label key={c} className="flex cursor-pointer items-center gap-2 rounded-full border border-line-strong px-3 py-1.5 text-sm has-checked:border-brand has-checked:bg-brand/10">
                <input type="checkbox" name="channels" value={c} defaultChecked={c === "Instagram" || c === "WhatsApp"} className="accent-brand" />
                {c}
              </label>
            ))}
          </div>
          {e.channels && <p className="mt-1 text-sm text-danger">{e.channels[0]}</p>}
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Público (opcional)" name="audience" maxLength={300} placeholder="Ex.: mães de primeira viagem" errors={e.audience} />
          <TextArea label="Observações (opcional)" name="notes" rows={2} maxLength={800} placeholder="Ex.: foco em frete grátis, evitar humor" errors={e.notes} />
        </div>
        <SubmitButton className="sm:w-fit" pendingLabel="Montando o plano, pode levar até 1 minuto...">
          <Rocket className="size-4" /> Gerar plano de campanha
        </SubmitButton>
      </fieldset>
    </form>
  );
}
