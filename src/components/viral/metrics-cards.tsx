import { DollarSign, Eye, Heart, Package } from "lucide-react";
import { formatCompact, formatRevenue, hasMetrics, metricsCaption, type ViralMetrics } from "@/lib/viral/metrics";

/** Cards de métricas reais. Não renderiza nada sem número, fonte e data. */
export function MetricsCards({ metrics, compact = false }: { metrics: ViralMetrics; compact?: boolean }) {
  if (!hasMetrics(metrics)) return null;
  const items = [
    metrics.revenueCents !== null && { key: "faturou", label: "Faturou", value: formatRevenue(metrics.revenueCents), icon: DollarSign },
    metrics.sales !== null && { key: "vendas", label: "Vendas", value: formatCompact(metrics.sales), icon: Package },
    metrics.views !== null && { key: "views", label: "Views", value: formatCompact(metrics.views), icon: Eye },
    metrics.likes !== null && { key: "likes", label: "Likes", value: formatCompact(metrics.likes), icon: Heart },
  ].filter(Boolean) as { key: string; label: string; value: string; icon: typeof Eye }[];

  if (compact) {
    return (
      <div className="grid gap-1">
        <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-soft">
          {items.map((i) => (
            <span key={i.key} className="inline-flex items-center gap-1">
              <i.icon className="size-3.5 text-brand" aria-hidden="true" />
              <span className="sr-only">{i.label}:</span>
              {i.value}
            </span>
          ))}
        </p>
        <p className="text-[11px] text-muted">{metricsCaption(metrics)}</p>
      </div>
    );
  }

  return (
    <div className="grid gap-2">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {items.map((i) => (
          <div key={i.key} className="rounded-xl border border-line bg-surface-2/60 px-3 py-2.5">
            <p className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-muted">
              <i.icon className="size-3.5" aria-hidden="true" /> {i.label}
            </p>
            <p className="mt-1 text-lg font-bold">{i.value}</p>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted">{metricsCaption(metrics)}</p>
    </div>
  );
}
