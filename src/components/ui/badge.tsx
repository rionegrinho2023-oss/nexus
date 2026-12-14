import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Badge({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full border border-brand/30 bg-brand/10 px-3 py-1 text-xs font-medium text-brand-300",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Selo obrigatório em qualquer bloco com dados demonstrativos. */
export function DemoBadge({ className, label = "Dados demonstrativos" }: { className?: string; label?: string }) {
  return (
    <span
      title="Valores ilustrativos. Não representam vendas ou resultados reais."
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-black/40 px-2.5 py-0.5 text-[11px] font-medium text-ink-soft",
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-amber-400" aria-hidden />
      {label}
    </span>
  );
}
