/**
 * Métricas reais de um vídeo da vitrine. Os números vêm de uma fonte (copiados pelo admin ou,
 * no futuro, de um provedor de dados) e só aparecem com a fonte e a data da coleta.
 * Nada aqui inventa ou estima número.
 */

export type ViralMetrics = {
  revenueCents: number | null;
  sales: number | null;
  views: number | null;
  likes: number | null;
  source: string | null;
  collectedOn: string | null;
};

export type ViralMetricsRow = {
  revenue_cents: number | string | null;
  sales_count: number | string | null;
  views_count: number | string | null;
  likes_count: number | string | null;
  metrics_source: string | null;
  metrics_collected_on: string | null;
};

const num = (v: number | string | null | undefined) => {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

export function metricsFromRow(r: ViralMetricsRow): ViralMetrics {
  return {
    revenueCents: num(r.revenue_cents),
    sales: num(r.sales_count),
    views: num(r.views_count),
    likes: num(r.likes_count),
    source: r.metrics_source ?? null,
    collectedOn: r.metrics_collected_on ?? null,
  };
}

/** Só mostra métricas quando há pelo menos um número E a fonte e a data. */
export function hasMetrics(m: ViralMetrics) {
  const any = m.revenueCents !== null || m.sales !== null || m.views !== null || m.likes !== null;
  return any && Boolean(m.source) && Boolean(m.collectedOn);
}

const compactFmt = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
const brlFmt = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });

/** 2600 -> "2,6 mil"; 1700000 -> "1,7 mi". */
export function formatCompact(n: number) {
  return compactFmt.format(n);
}

/** 5262100 centavos -> "R$ 52.621". */
export function formatRevenue(cents: number) {
  return brlFmt.format(Math.round(cents / 100));
}

/** "2026-12-14" -> "14/12/2026" (a data é do calendário, sem fuso). */
export function formatCollectedOn(date: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : date;
}

export function metricsCaption(m: ViralMetrics) {
  if (!m.source || !m.collectedOn) return null;
  return `Fonte: ${m.source} · coletado em ${formatCollectedOn(m.collectedOn)}`;
}

/** Cliques na loja: o usuário só vê quando alguém já clicou; o admin vê sempre. */
export function showClicks(clicks: number, isAdmin: boolean) {
  return isAdmin || clicks > 0;
}
