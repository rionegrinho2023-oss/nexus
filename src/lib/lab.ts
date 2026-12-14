/** Regras do Laboratório (puras, testáveis). */
export const MIN_CLICKS_FOR_LEADER = 30;

export type VariantResult = { id: string; title: string; clicks: number; conversions: number; revenueCents: number };

/**
 * Líder só com dados suficientes: toda variação com pelo menos 30 cliques
 * e uma vantagem clara (taxa de vendas, ou cliques se ninguém vendeu).
 */
export function pickLeader(variants: VariantResult[]): { id: string; reason: string } | null {
  if (variants.length < 2 || variants.some((v) => v.clicks < MIN_CLICKS_FOR_LEADER)) return null;
  const anySale = variants.some((v) => v.conversions > 0);
  const score = (v: VariantResult) => (anySale ? v.conversions / v.clicks : v.clicks);
  const sorted = [...variants].sort((a, b) => score(b) - score(a));
  const [first, second] = sorted;
  if (score(first) === score(second)) return null;
  // Exige pelo menos 10% de vantagem relativa sobre a segunda colocada.
  if (score(second) > 0 && score(first) / score(second) < 1.1) return null;
  return { id: first.id, reason: anySale ? "maior taxa de vendas por clique" : "mais cliques (ainda sem vendas)" };
}
