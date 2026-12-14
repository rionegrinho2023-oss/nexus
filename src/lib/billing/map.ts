/**
 * Regras puras de cobrança (sem rede), usadas pelo webhook e pelos testes.
 */
import type { PlanId } from "@/config/plans";

export type DbSubscriptionStatus = "incomplete" | "trialing" | "active" | "past_due" | "canceled";

/** Converte o status do Stripe para o do banco. Desconhecido conta como cancelado (fecha o acesso). */
export function mapStripeStatus(status: string): DbSubscriptionStatus {
  switch (status) {
    case "active":
      return "active";
    case "trialing":
      return "trialing";
    case "past_due":
    case "unpaid":
      return "past_due";
    case "incomplete":
      return "incomplete";
    default:
      return "canceled"; // canceled, incomplete_expired, paused e valores novos
  }
}

/** Plano a partir do ID do preço. Preço desconhecido => null (não libera nada). */
export function planFromPrice(priceId: string | null | undefined, prices: { pro?: string; plus?: string }): PlanId | null {
  if (!priceId) return null;
  if (prices.pro && priceId === prices.pro) return "pro";
  if (prices.plus && priceId === prices.plus) return "plus";
  return null;
}

/** Status que dão acesso ao plano. past_due mantém acesso enquanto o Stripe tenta cobrar de novo. */
export function isLiveStatus(status: string | null | undefined, periodEnd: string | null | undefined, now = Date.now()) {
  if (!status || !["active", "trialing", "past_due"].includes(status)) return false;
  if (!periodEnd) return true;
  // Tolerância de 3 dias após o fim do período para o webhook de renovação chegar.
  return new Date(periodEnd).getTime() + 3 * 24 * 60 * 60 * 1000 > now;
}

/** Faturas que recarregam os vídeos do plano. */
export function invoiceRefillsCredits(billingReason: string | null | undefined) {
  return billingReason === "subscription_create" || billingReason === "subscription_cycle" || billingReason === "subscription_update";
}

/** Quantos vídeos a fatura libera: no teste grátis, só os do teste (nunca mais que o plano). */
export function allowanceForInvoice(status: string, monthly: number, trialVideos: number) {
  const trial = status === "trialing";
  return { target: trial ? Math.min(trialVideos, monthly) : monthly, trial };
}

export const toIso = (unix: number | null | undefined) => (typeof unix === "number" ? new Date(unix * 1000).toISOString() : null);
