import { MousePointerClick, ShoppingCart, Star, TrendingUp } from "lucide-react";
import { DemoBadge } from "@/components/ui";
import { demoKpis, demoSeries } from "@/lib/demo-data";
import { MiniChart } from "./mini-chart";

const kpiIcons = { cart: ShoppingCart, users: MousePointerClick, trend: TrendingUp, star: Star };

/** Prévia visual do dashboard (Fase 2). Somente dados demonstrativos. */
export function DashboardPreview() {
  return (
    <div className="card card-glow overflow-hidden p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 rounded-full bg-brand/15 px-3 py-1 text-xs font-medium text-brand-300">
          <span className="size-1.5 animate-pulse-soft rounded-full bg-brand" /> Exemplo do painel
        </span>
        <DemoBadge />
      </div>
      <p className="mt-4 text-xl font-bold sm:text-2xl">
        Assim fica o <span className="text-brand">seu painel</span>
      </p>
      <p className="text-sm text-muted">Números ilustrativos. Na sua conta aparecem só os seus resultados.</p>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {demoKpis.map((k) => {
          const Icon = kpiIcons[k.icon];
          return (
            <div key={k.label} className="rounded-2xl border border-line bg-black/30 p-3.5">
              <Icon className="size-5 text-brand" />
              <p className="mt-3 text-lg font-bold leading-none">{k.value}</p>
              <p className="mt-1.5 text-xs font-medium text-success">↑ {k.delta}</p>
              <p className="mt-1 text-xs text-muted">{k.label}</p>
            </div>
          );
        })}
      </div>

      <div className="relative mt-5 h-36 sm:h-44">
        <MiniChart data={demoSeries} id="hero" />
        <div className="absolute right-[18%] top-1 rounded-xl border border-line-strong bg-surface-2/90 px-3 py-1.5 text-xs shadow-lg backdrop-blur">
          <p className="font-bold">R$ 842,17</p>
          <p className="text-muted">Hoje</p>
        </div>
      </div>
    </div>
  );
}
