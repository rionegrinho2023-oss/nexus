/**
 * Converte texto em reais para centavos inteiros. Aceita "1.299,90", "129,9", "129.90", "R$ 49".
 * Retorna null se o texto não for um valor válido.
 */
export function parseBRLToCents(input: unknown): number | null {
  if (typeof input !== "string") return null;
  let s = input.trim().replace(/^R\$\s*/i, "").replace(/\s/g, "");
  if (!s || s.length > 20) return null;
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+([.,]\d{1,2})?$/.test(s)) return null;
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const value = Number(s);
  if (!Number.isFinite(value) || value < 0 || value > 10_000_000) return null;
  return Math.round(value * 100);
}

/** Centavos para o texto usado nos campos de formulário ("1299,90"). */
export function centsToInput(cents: number | null) {
  if (cents == null) return "";
  return (cents / 100).toFixed(2).replace(".", ",");
}

export function commissionPercent(priceCents: number | null, commissionCents: number | null) {
  if (priceCents == null || commissionCents == null || priceCents <= 0) return 0;
  return Math.round((commissionCents / priceCents) * 1000) / 10;
}
