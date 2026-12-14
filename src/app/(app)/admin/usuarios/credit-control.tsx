"use client";

import { useActionState } from "react";
import { adjustCreditsAction, type CreditState } from "../actions";

/** Ajuste manual de vídeos (bônus ou correção). Fica registrado no log do admin. */
export function CreditControl({ userId, email }: { userId: string; email: string }) {
  const [state, action, pending] = useActionState<CreditState, FormData>(adjustCreditsAction, {});
  return (
    <details className="group relative inline-block text-left">
      <summary className="cursor-pointer list-none rounded-full border border-line-strong px-3 py-1 text-xs text-ink-soft hover:border-brand/50 hover:text-ink">
        Ajustar
      </summary>
      <form action={action} className="absolute right-0 z-20 mt-2 grid w-64 gap-2 rounded-2xl border border-line-strong bg-surface-2 p-3 shadow-xl">
        <input type="hidden" name="userId" value={userId} />
        <p className="text-xs text-muted">Vídeos de {email}. Use número negativo para remover.</p>
        <label className="grid gap-1 text-xs">
          Quantidade
          <input name="amount" type="number" required step={1} min={-10000} max={10000} className="h-9 rounded-lg border border-line-strong bg-black/40 px-2 text-sm" />
        </label>
        <label className="grid gap-1 text-xs">
          Motivo
          <input name="reason" required minLength={3} maxLength={200} className="h-9 rounded-lg border border-line-strong bg-black/40 px-2 text-sm" />
        </label>
        <button type="submit" disabled={pending} className="h-9 rounded-lg bg-brand text-sm font-semibold text-white disabled:opacity-60">
          {pending ? "Salvando..." : "Salvar"}
        </button>
        {state.error && <p role="alert" className="text-xs text-danger">{state.error}</p>}
        {state.ok && <p role="status" className="text-xs text-brand">{state.ok}</p>}
      </form>
    </details>
  );
}
