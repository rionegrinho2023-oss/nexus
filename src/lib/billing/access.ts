import "server-only";
import { cache } from "react";
import { getCurrentUser, isCurrentUserAdmin } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import type { PlanId } from "@/config/plans";
import { isLiveStatus } from "./map";
import { isPaymentsConfigured } from "./stripe";

export type SubscriptionRow = {
  id: string;
  plan_id: PlanId;
  status: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  provider_customer_id: string | null;
};

export type Entitlements = {
  isAdmin: boolean;
  /** Pagamentos configurados? Sem Stripe, o NEXUS fica liberado para teste. */
  paymentsOn: boolean;
  subscription: SubscriptionRow | null;
  plan: PlanId | null;
  canUseAi: boolean;
  analyticsMaxDays: 7 | 30 | 90;
  customerId: string | null;
  /** Nunca assinou antes: o checkout oferece o teste grátis. */
  trialEligible: boolean;
};

/** Plano e permissões do usuário logado, lidos no servidor (nunca do navegador). */
export const getEntitlements = cache(async (): Promise<Entitlements | null> => {
  const user = await getCurrentUser();
  if (!user) return null;
  const [isAdmin, supabase] = await Promise.all([isCurrentUserAdmin(), createClient()]);
  const { data } = await supabase
    .from("subscriptions")
    .select("id, plan_id, status, current_period_end, cancel_at_period_end, provider_customer_id")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(10);
  const rows = (data ?? []) as SubscriptionRow[];
  const live = rows.find((s) => isLiveStatus(s.status, s.current_period_end)) ?? null;
  const paymentsOn = isPaymentsConfigured();
  const open = isAdmin || !paymentsOn;

  return {
    isAdmin,
    paymentsOn,
    subscription: live,
    plan: live?.plan_id ?? null,
    canUseAi: open || Boolean(live),
    analyticsMaxDays: open || live?.plan_id === "plus" ? 90 : live ? 30 : 7,
    customerId: rows.find((s) => s.provider_customer_id)?.provider_customer_id ?? null,
    trialEligible: rows.length === 0,
  };
});

export const NO_PLAN_MESSAGE = "Assine o PRO ou o PLUS para usar a IA.";

/** Checagem no servidor antes de qualquer geração com IA. Devolve a mensagem de erro ou null. */
export async function aiAccessError() {
  const ent = await getEntitlements();
  return ent?.canUseAi ? null : NO_PLAN_MESSAGE;
}
