/** Funções puras de Analytics (sem acesso a banco), testáveis. */

export type DayPoint = { day: string; clicks: number; conversions: number; revenueCents: number };

export const PERIODS = [7, 30, 90] as const;
export type Period = (typeof PERIODS)[number];

/** Data de hoje (AAAA-MM-DD) no fuso de São Paulo. */
export function todaySP(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

function addDays(iso: string, delta: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

/** Completa os dias sem eventos com zero, do mais antigo ao mais recente. */
export function fillDays(rows: { day: string; clicks: number | string; conversions: number | string; revenue_cents: number | string }[], days: number, today = todaySP()): DayPoint[] {
  const byDay = new Map(rows.map((r) => [String(r.day).slice(0, 10), r]));
  const out: DayPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = addDays(today, -i);
    const r = byDay.get(day);
    out.push({ day, clicks: Number(r?.clicks ?? 0), conversions: Number(r?.conversions ?? 0), revenueCents: Number(r?.revenue_cents ?? 0) });
  }
  return out;
}

export function totals(points: DayPoint[]) {
  const t = points.reduce((a, p) => ({ clicks: a.clicks + p.clicks, conversions: a.conversions + p.conversions, revenueCents: a.revenueCents + p.revenueCents }), {
    clicks: 0,
    conversions: 0,
    revenueCents: 0,
  });
  return { ...t, rate: conversionRate(t.conversions, t.clicks) };
}

/** Taxa de conversão em % com 1 casa, ou null sem cliques. */
export function conversionRate(conversions: number, clicks: number) {
  if (clicks <= 0) return null;
  return Math.round((conversions / clicks) * 1000) / 10;
}

/** Período pedido limitado ao que o plano permite. */
export function clampPeriod(requested: unknown, maxDays: number): Period {
  const n = Number(requested);
  const wanted = (PERIODS as readonly number[]).includes(n) ? (n as Period) : 7;
  const allowed = PERIODS.filter((p) => p <= maxDays);
  return wanted <= maxDays ? wanted : (allowed[allowed.length - 1] ?? 7);
}

/** Data AAAA-MM-DD válida, até 1 dia no futuro e 365 no passado. */
export function isValidSaleDate(iso: string, today = todaySP()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== iso) return false;
  return iso <= addDays(today, 1) && iso >= addDays(today, -365);
}
