"use client";

import { useActionState } from "react";
import { Alert, Checkbox, Field, SubmitButton, TextArea } from "@/components/ui/form";
import type { FormState } from "@/lib/validation/auth";
import { updateViralMetricsAction } from "../actions";

export type MetricsFormDefaults = {
  id: string;
  revenue: string;
  sales: string;
  views: string;
  likes: string;
  source: string;
  collectedOn: string;
  transcript: string;
  madeWithAi: boolean;
};

export function ViralMetricsForm({ defaults, today }: { defaults: MetricsFormDefaults; today: string }) {
  const [state, action] = useActionState<FormState, FormData>(updateViralMetricsAction, {});
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="grid gap-6" noValidate>
      <input type="hidden" name="id" value={defaults.id} />
      {state.error && <Alert>{state.error}</Alert>}
      {state.ok && <Alert tone="success">{state.message}</Alert>}

      <section className="card grid gap-4 p-5">
        <div>
          <h2 className="font-semibold">Métricas reais</h2>
          <p className="mt-1 text-sm text-muted">
            Copie os números de uma fonte que você confere (TikTok Shop, Kalodata, FastMoss). Os cards só aparecem para os afiliados com a fonte e a data. Deixe tudo em branco para não mostrar nada.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Faturamento (R$)" name="revenue" inputMode="decimal" maxLength={30} defaultValue={defaults.revenue} placeholder="Ex.: 52621,00" errors={e.revenue} />
          <Field label="Vendas" name="sales" inputMode="numeric" maxLength={20} defaultValue={defaults.sales} placeholder="Ex.: 2600" errors={e.sales} />
          <Field label="Views" name="views" inputMode="numeric" maxLength={20} defaultValue={defaults.views} placeholder="Ex.: 6800000" errors={e.views} />
          <Field label="Likes" name="likes" inputMode="numeric" maxLength={20} defaultValue={defaults.likes} placeholder="Ex.: 47100" errors={e.likes} />
          <Field label="Fonte dos números" name="source" maxLength={80} defaultValue={defaults.source} placeholder="Ex.: Kalodata" errors={e.source} />
          <Field label="Data da coleta" name="collectedOn" type="date" max={today} defaultValue={defaults.collectedOn} errors={e.collectedOn} />
        </div>
      </section>

      <section className="card grid gap-3 p-5">
        <h2 className="font-semibold">Como o vídeo foi feito</h2>
        <Checkbox
          label="Vídeo feito com IA"
          name="madeWithAi"
          defaultChecked={defaults.madeWithAi}
          hint="Marque só se você sabe que foi feito com IA (avatar, voz ou imagens geradas). Aparece no filtro “Feito com IA” da vitrine."
        />
      </section>

      <section className="card grid gap-4 p-5">
        <div>
          <h2 className="font-semibold">Transcrição do vídeo</h2>
          <p className="mt-1 text-sm text-muted">Cole o que é falado no vídeo. A IA usa a transcrição para explicar o insight viral e para gerar roteiros parecidos.</p>
        </div>
        <TextArea label="Transcrição" name="transcript" rows={8} maxLength={20000} defaultValue={defaults.transcript} errors={e.transcript} />
      </section>

      <div className="sm:max-w-xs">
        <SubmitButton pendingLabel="Salvando...">Salvar</SubmitButton>
      </div>
    </form>
  );
}
