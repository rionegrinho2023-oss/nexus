import "server-only";
import Stripe from "stripe";
import { env, integrations } from "@/lib/env.server";
import type { PlanId } from "@/config/plans";

let client: Stripe | null = null;

/** Cliente do Stripe (só servidor). Criado na primeira chamada. */
export function getStripe() {
  if (!env.STRIPE_SECRET_KEY) throw new Error("Stripe não configurado");
  client ??= new Stripe(env.STRIPE_SECRET_KEY, { maxNetworkRetries: 2, timeout: 20_000 });
  return client;
}

export const isPaymentsConfigured = () => integrations.payments;

export const stripePrices = () => ({ pro: env.STRIPE_PRICE_PRO, plus: env.STRIPE_PRICE_PLUS });

export function priceForPlan(plan: PlanId) {
  return plan === "pro" ? env.STRIPE_PRICE_PRO : env.STRIPE_PRICE_PLUS;
}
