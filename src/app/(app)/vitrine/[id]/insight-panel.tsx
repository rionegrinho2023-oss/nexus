"use client";

import { useActionState } from "react";
import { Sparkles } from "lucide-react";
import { Alert, SubmitButton } from "@/components/ui/form";
import type { ViralInsight } from "@/lib/data/viral";
import { generateViralInsightAction, type InsightState } from "../actions";

export function InsightView({ insight }: { insight: ViralInsight }) {
  return (
    <div className="grid gap-4 text-sm leading-relaxed">
      <p className="text-ink-soft">{insight.resumo}</p>
      {(
        [
          ["Gancho", insight.gancho],
          ["Estrutura", insight.estrutura],
          ["Chamada para ação", insight.cta],
        ] as const
      ).map(([label, text]) => (
        <section key={label} className="rounded-xl border border-line bg-surface-2/60 p-3">
          <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted">{label}</h4>
          <p className="mt-1 text-ink-soft">{text}</p>
        </section>
      ))}
      {insight.como_replicar.length > 0 && (
        <section>
          <h4 className="font-semibold">Como fazer um vídeo parecido</h4>
          <ul className="mt-2 grid list-disc gap-1 pl-5 text-ink-soft">
            {insight.como_replicar.map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
        </section>
      )}
      <p className="text-xs text-muted">Análise feita pela IA a partir do título, das anotações e da transcrição do vídeo.</p>
    </div>
  );
}

export function InsightPanel({ videoId, hasTranscript, disabled, disabledReason }: { videoId: string; hasTranscript: boolean; disabled: boolean; disabledReason?: string }) {
  const [state, action] = useActionState<InsightState, FormData>(generateViralInsightAction, {});
  if (state.insight) return <InsightView insight={state.insight} />;
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="videoId" value={videoId} />
      {disabledReason && <Alert tone="info">{disabledReason}</Alert>}
      {state.error && <Alert>{state.error}</Alert>}
      <p className="text-sm text-ink-soft">A IA explica por que esse vídeo funciona: o gancho, a estrutura e a chamada para ação, com dicas para você fazer um parecido.</p>
      {!hasTranscript && <p className="text-xs text-muted">Este vídeo ainda não tem transcrição cadastrada, então a análise será parcial.</p>}
      <fieldset disabled={disabled} className="disabled:opacity-60">
        <SubmitButton pendingLabel="Analisando...">
          <Sparkles className="size-4" /> Ver insight viral
        </SubmitButton>
      </fieldset>
    </form>
  );
}
