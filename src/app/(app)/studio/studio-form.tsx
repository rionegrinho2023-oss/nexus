"use client";

import { useActionState } from "react";
import { Sparkles } from "lucide-react";
import { Alert, Field, SelectField, SubmitButton, TextArea } from "@/components/ui/form";
import { StudioResult } from "@/components/ai/studio-result";
import { STUDIO_KINDS, TONES } from "@/config/ai";
import { generateStudioAction, type StudioState } from "./actions";

export function StudioForm({ products, disabled, defaultProductId }: { products: { id: string; name: string }[]; disabled: boolean; defaultProductId?: string }) {
  const [state, action] = useActionState<StudioState, FormData>(generateStudioAction, {});
  const e = state.fieldErrors ?? {};
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,26rem)_1fr]">
      <form action={action} className="card grid h-fit gap-4 p-5" noValidate>
        <fieldset disabled={disabled} className="grid gap-4 disabled:opacity-60">
          <SelectField label="O que você quer criar?" name="kind" defaultValue="legenda" errors={e.kind}>
            {Object.entries(STUDIO_KINDS).map(([v, k]) => (
              <option key={v} value={v}>
                {k.label} ({k.hint})
              </option>
            ))}
          </SelectField>
          <SelectField label="Produto do marketplace" name="productId" defaultValue={defaultProductId ?? ""} errors={e.productId}>
            <option value="">Nenhum (vou descrever)</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </SelectField>
          <TextArea
            label="Sobre o que divulgar"
            name="about"
            rows={3}
            maxLength={1500}
            placeholder="Ex.: fone bluetooth com cancelamento de ruído, bateria de 30 h"
            hint="Obrigatório se não escolher um produto. A IA usa só o que você informar."
            errors={e.about}
          />
          <Field label="Público (opcional)" name="audience" maxLength={300} placeholder="Ex.: estudantes que usam transporte público" errors={e.audience} />
          <div className="grid grid-cols-2 gap-3">
            <SelectField label="Tom" name="tone" defaultValue="descontraido" errors={e.tone}>
              {Object.entries(TONES).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </SelectField>
            <SelectField label="Variações" name="variations" defaultValue="3" errors={e.variations}>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </SelectField>
          </div>
          <SubmitButton pendingLabel="Gerando, pode levar alguns segundos...">
            <Sparkles className="size-4" /> Gerar com IA
          </SubmitButton>
        </fieldset>
      </form>

      <section aria-live="polite" aria-label="Resultado" className="min-w-0">
        {state.error && <Alert>{state.error}</Alert>}
        {state.result ? (
          <div className="grid gap-3">
            {state.message && <Alert tone="success">{state.message}</Alert>}
            <StudioResult output={state.result} />
          </div>
        ) : (
          !state.error && (
            <div className="grid h-full min-h-48 place-items-center rounded-2xl border border-dashed border-line-strong p-6 text-center text-sm text-muted">
              O texto gerado aparece aqui. Revise antes de publicar.
            </div>
          )
        )}
      </section>
    </div>
  );
}
