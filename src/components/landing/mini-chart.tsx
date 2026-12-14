import { cn } from "@/lib/utils";

/**
 * Gráfico de linha leve em SVG (sem biblioteca). Recebe valores 0–100.
 * Usado apenas com dados demonstrativos na landing.
 */
export function MiniChart({ data, className, id }: { data: number[]; className?: string; id: string }) {
  const w = 600;
  const h = 200;
  const step = w / (data.length - 1);
  const pts = data.map((v, i) => [i * step, h - (v / 100) * (h - 20) - 10] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${line} L${w},${h} L0,${h} Z`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={cn("h-full w-full", className)} aria-hidden>
      <defs>
        <linearGradient id={`area-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff6038" stopOpacity="0.35" />
          <stop offset="1" stopColor="#ff6038" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0.25, 0.5, 0.75].map((f) => (
        <line key={f} x1="0" x2={w} y1={h * f} y2={h * f} stroke="rgba(255,255,255,0.06)" vectorEffect="non-scaling-stroke" />
      ))}
      <path d={area} fill={`url(#area-${id})`} />
      <path d={line} fill="none" stroke="#ff6038" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}
