"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Clapperboard, ListOrdered, Lock, Mic, Sparkles, Zap } from "lucide-react";
import { StudioResult } from "@/components/ai/studio-result";
import { Alert, Field, SelectField, SubmitButton, TextArea } from "@/components/ui/form";
import { cn } from "@/lib/utils";
import { SCRIPT_COUNTS } from "@/lib/validation/viral";
import { generateViralScriptsAction, type ScriptsState } from "../actions";

const COUNT_HINT: Record<number, string> = { 1: "Testar o formato", 3: "Variar na semana", 5: "Escalar seu conteúdo" };

type Mode = "video" | "catalogo" | "proprio";

export function ScriptsPanel({
  videoId,
  videoProduct,
  products,
  balance,
  disabled,
  disabledReason,
  maxCount,
}: {
  videoId: string;
  videoProduct: { name: string; image_url: string | null } | null;
  products: { id: string; name: string }[];
  balance: number;
  disabled: boolean;
  disabledReason?: string;
  /** Sem assinatura: só 1 roteiro por vez. */
  maxCount?: number;
}) {
  const [state, action] = useActionState<ScriptsState, FormData>(generateViralScriptsAction, {});
  const [count, setCount] = useState<number>(1);
  const [mode, setMode] = useState<Mode>("video");
  const e = state.fieldErrors ?? {};
  const current = state.balance ?? balance;

  return (
    <div className="grid gap-5">
      <form action={action} className="grid gap-5" noValidate>
        <input type="hidden" name="videoId" value={videoId} />
        <input type="hidden" name="productMode" value={mode} />
        <input type="hidden" name="count" value={count} />
        {disabledReason && <Alert tone="info">{disabledReason}</Alert>}
        {state.error && <Alert>{state.error}</Alert>}

        <fieldset disabled={disabled} className="grid gap-5 disabled:opacity-60">
          <section className="grid gap-3">
            <h3 className="flex items-center gap-2 font-semibold">
              <span className="grid size-6 place-items-center rounded-full bg-brand text-xs text-white">1</span> Para qual produto?
            </h3>
            {mode === "video" ? (
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface-2/60 p-3">
                {videoProduct?.image_url?.startsWith("https://") && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={videoProduct.image_url} alt="" className="size-12 rounded-lg object-cover" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Produto deste vídeo</p>
                  <p className="truncate text-sm font-medium">{videoProduct?.name ?? "O produto mostrado no vídeo"}</p>
                </div>
                <button type="button" onClick={() => setMode("catalogo")} className="rounded-lg border border-line-strong px-3 py-2 text-sm hover:border-brand">
                  Trocar produto
                </button>
              </div>
            ) : (
              <div className="grid gap-3 rounded-xl border border-line bg-surface-2/60 p-3">
                <div className="flex flex-wrap gap-2 text-sm" role="radiogroup" aria-label="Origem do produto">
                  {(
                    [
                      ["catalogo", "Do catálogo NEXUS"],
                      ["proprio", "Meu produto"],
                      ["video", "Voltar ao produto do vídeo"],
                    ] as const
                  ).map(([m, label]) => (
                    <button
                      key={m}
                      type="button"
                      role="radio"
                      aria-checked={mode === m}
                      onClick={() => setMode(m)}
                      className={cn("rounded-lg border px-3 py-1.5", mode === m ? "border-brand text-ink" : "border-line-strong text-muted hover:text-ink")}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {mode === "catalogo" ? (
                  <SelectField label="Produto do catálogo" name="productId" defaultValue="" errors={e.productId}>
                    <option value="">Escolha...</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </SelectField>
                ) : (
                  <>
                    <Field label="Nome do seu produto" name="customName" maxLength={160} placeholder="Ex.: Kit de pincéis de maquiagem 12 peças" errors={e.customName} />
                    <TextArea
                      label="Detalhes (opcional)"
                      name="customDescription"
                      rows={3}
                      maxLength={1500}
                      placeholder="O que é, para quem serve, diferenciais. A IA usa só o que você escrever."
                      errors={e.customDescription}
                    />
                  </>
                )}
              </div>
            )}
            <p className="text-xs text-muted">Vende outra coisa? Troque pelo seu produto e a IA adapta o roteiro para ele.</p>
          </section>

          <section className="grid gap-3">
            <h3 className="flex items-center gap-2 font-semibold">
              <span className="grid size-6 place-items-center rounded-full bg-brand text-xs text-white">2</span> Quantos roteiros?
            </h3>
            <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Quantidade de roteiros">
              {SCRIPT_COUNTS.map((n) => {
                const locked = maxCount !== undefined && n > maxCount;
                if (locked)
                  return (
                    <Link key={n} href="/assinatura" className="relative grid rounded-xl border border-dashed border-line-strong p-3 text-left hover:border-brand">
                      <span className="flex items-baseline justify-between gap-2">
                        <span>
                          <span className="text-2xl font-bold">{n}</span> roteiros
                        </span>
                        <Lock className="size-4 text-brand" />
                      </span>
                      <span className="mt-1 block text-xs text-brand">Assine para liberar</span>
                    </Link>
                  );
                return (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={count === n}
                  onClick={() => setCount(n)}
                  className={cn(
                    "relative rounded-xl border p-3 text-left",
                    count === n ? "border-brand bg-brand/10" : "border-line bg-surface-2/60 hover:border-line-strong",
                  )}
                >
                  {n === 3 && <span className="absolute -top-2 right-3 rounded-full bg-brand px-2 py-0.5 text-[10px] font-bold uppercase text-white">Mais escolhido</span>}
                  <span className="flex items-baseline justify-between gap-2">
                    <span>
                      <span className="text-2xl font-bold">{n}</span> {n === 1 ? "roteiro" : "roteiros"}
                    </span>
                    <span className="text-xs text-muted">{n === 1 ? "1 crédito" : `${n} créditos`}</span>
                  </span>
                  <span className="mt-1 block text-xs text-muted">{COUNT_HINT[n]}</span>
                </button>
                );
              })}
            </div>
            {e.count && <p className="text-xs text-danger">{e.count[0]}</p>}
          </section>

          <section>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">Em cada roteiro</p>
            <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-soft">
              <li className="inline-flex items-center gap-1.5"><Zap className="size-4 text-brand" /> Um gancho diferente</li>
              <li className="inline-flex items-center gap-1.5"><Mic className="size-4 text-brand" /> Texto pronto para falar</li>
              <li className="inline-flex items-center gap-1.5"><ListOrdered className="size-4 text-brand" /> Ordem das cenas</li>
            </ul>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="text-sm">
              <span className="font-semibold">{count === 1 ? "1 crédito" : `${count} créditos`}</span>
              <span className="block text-xs text-muted">Você tem {current.toLocaleString("pt-BR")} disponíveis. Só desconta se os roteiros forem entregues.</span>
            </p>
            <SubmitButton pendingLabel="Gerando, pode levar alguns segundos...">
              <Sparkles className="size-4" /> Gerar {count === 1 ? "1 roteiro" : `${count} roteiros`}
            </SubmitButton>
          </div>
        </fieldset>
      </form>

      {state.ok && state.result && (
        <section className="grid gap-3" aria-live="polite">
          <Alert tone="success">{state.message}</Alert>
          <h3 className="flex items-center gap-2 font-semibold">
            <Clapperboard className="size-4 text-brand" /> Seus roteiros
          </h3>
          <StudioResult output={state.result} />
        </section>
      )}
    </div>
  );
}
