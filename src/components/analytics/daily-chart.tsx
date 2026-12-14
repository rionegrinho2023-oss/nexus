"use client";

import { useState } from "react";
import type { DayPoint } from "@/lib/analytics";
import { cn, formatBRL } from "@/lib/utils";

type Metric = "clicks" | "conversions" | "revenueCents";
const METRICS: { key: Metric; label: string }[] = [
  { key: "clicks", label: "Cliques" },
  { key: "conversions", label: "Vendas" },
  { key: "revenueCents", label: "Comissão" },
];

const dayFmt = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", timeZone: "UTC" });
const fmtDay = (iso: string) => dayFmt.format(new Date(`${iso}T12:00:00Z`));
const fmtValue = (m: Metric, v: number) => (m === "revenueCents" ? formatBRL(v) : v.toLocaleString("pt-BR"));

/** Escala "redonda" para o eixo: 1, 2, 5 × 10^n. */
function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  return ([1, 2, 5, 10].find((m) => m * p >= v) ?? 10) * p;
}

export function DailyChart({ points }: { points: DayPoint[] }) {
  const [metric, setMetric] = useState<Metric>("clicks");
  const [hover, setHover] = useState<number | null>(null);
  const values = points.map((p) => p[metric]);
  const max = niceMax(Math.max(...values));
  const empty = values.every((v) => v === 0);
  const labelEvery = points.length <= 7 ? 1 : points.length <= 30 ? 5 : 15;
  const active = hover !== null ? points[hover] : null;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div role="tablist" aria-label="Métrica do gráfico" className="inline-flex rounded-full border border-line p-1">
          {METRICS.map((m) => (
            <button
              key={m.key}
              type="button"
              role="tab"
              aria-selected={metric === m.key}
              onClick={() => setMetric(m.key)}
              className={cn("h-8 rounded-full px-3 text-sm transition-colors", metric === m.key ? "bg-white/10 text-ink" : "text-muted hover:text-ink")}
            >
              {m.label}
            </button>
          ))}
        </div>
        <p className="text-sm text-ink-soft" aria-live="polite">
          {active ? (
            <>
              {fmtDay(active.day)}: <strong className="text-ink">{fmtValue(metric, active[metric])}</strong>
            </>
          ) : (
            <span className="text-muted">Passe o dedo ou o mouse nas barras</span>
          )}
        </p>
      </div>

      <div className="relative">
        {/* Grade discreta: topo, meio e base. */}
        <div className="pointer-events-none absolute inset-0 bottom-6 flex flex-col justify-between" aria-hidden>
          {[max, max / 2, 0].map((v, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="w-16 shrink-0 text-right text-[11px] text-muted">{fmtValue(metric, metric === "revenueCents" ? v : Math.round(v))}</span>
              <span className="h-px flex-1 bg-line" />
            </div>
          ))}
        </div>

        <div className="ml-[4.5rem] flex h-48 items-end gap-[2px] pb-6" role="img" aria-label={`Gráfico de ${METRICS.find((m) => m.key === metric)?.label.toLowerCase()} por dia`}>
          {points.map((p, i) => {
            const v = p[metric];
            const h = (v / max) * 100;
            return (
              <div
                key={p.day}
                className="relative flex h-full flex-1 cursor-default items-end"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onTouchStart={() => setHover(i)}
              >
                <div
                  className={cn("w-full rounded-t-[4px] bg-brand transition-opacity", hover !== null && hover !== i && "opacity-40", v === 0 && "bg-transparent")}
                  style={{ height: `${v > 0 ? Math.max(h, 1.5) : 0}%` }}
                />
                {i % labelEvery === (points.length - 1) % labelEvery && (
                  <span className="absolute -bottom-6 left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] text-muted">{fmtDay(p.day)}</span>
                )}
              </div>
            );
          })}
        </div>
        {empty && <p className="absolute inset-x-0 top-16 text-center text-sm text-muted">Nenhum registro neste período.</p>}
      </div>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer text-muted hover:text-ink">Ver tabela</summary>
        <div className="mt-2 max-h-64 overflow-auto rounded-xl border border-line">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-surface-2 text-xs text-muted">
              <tr>
                <th className="p-2 font-medium">Dia</th>
                <th className="p-2 text-right font-medium">Cliques</th>
                <th className="p-2 text-right font-medium">Vendas</th>
                <th className="p-2 text-right font-medium">Comissão</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {[...points].reverse().map((p) => (
                <tr key={p.day}>
                  <td className="p-2">{fmtDay(p.day)}</td>
                  <td className="p-2 text-right tabular-nums">{p.clicks.toLocaleString("pt-BR")}</td>
                  <td className="p-2 text-right tabular-nums">{p.conversions.toLocaleString("pt-BR")}</td>
                  <td className="p-2 text-right tabular-nums">{formatBRL(p.revenueCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
