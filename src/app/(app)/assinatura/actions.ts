"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser, getSiteUrl } from "@/lib/auth/dal";
import { getEntitlements } from "@/lib/billing/access";
import { getStripe, isPaymentsConfigured, priceForPlan } from "@/lib/billing/stripe";
import { TRIAL_DAYS } from "@/config/plans";

const planSchema = z.enum(["pro", "plus"]);

/** Abre o checkout do Stripe para o plano escolhido. Preço e usuário vêm do servidor. */
export async function startCheckoutAction(formData: FormData) {
  const user = await requireUser();
  if (!isPaymentsConfigured()) redirect("/assinatura?erro=pagamentos");
  const plan = planSchema.safeParse(formData.get("plan"));
  if (!plan.success) redirect("/assinatura?erro=plano");

  const ent = await getEntitlements();
  // Já tem plano ativo: troca ou cancelamento é pelo portal do Stripe (com proporcional).
  if (ent?.subscription) return openPortalAction();

  const price = priceForPlan(plan.data);
  let url: string | null = null;
  try {
    const site = getSiteUrl();
    const session = await getStripe().checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price, quantity: 1 }],
      client_reference_id: user.id,
      ...(ent?.customerId ? { customer: ent.customerId } : { customer_email: user.email || undefined }),
      // Teste grátis só na primeira assinatura. O Stripe pede o cartão agora e cobra no fim do teste;
      // sem cartão válido no fim, a assinatura é cancelada (nada de acesso de graça para sempre).
      payment_method_collection: "always",
      subscription_data: {
        metadata: { user_id: user.id, plan_id: plan.data },
        ...(ent?.trialEligible
          ? { trial_period_days: TRIAL_DAYS, trial_settings: { end_behavior: { missing_payment_method: "cancel" as const } } }
          : {}),
      },
      metadata: { user_id: user.id, plan_id: plan.data },
      locale: "pt-BR",
      success_url: `${site}/assinatura?status=sucesso`,
      cancel_url: `${site}/assinatura?status=cancelado`,
    });
    url = session.url;
  } catch (err) {
    console.error("[checkout]", err instanceof Error ? err.message : err);
  }
  if (!url) redirect("/assinatura?erro=checkout");
  redirect(url);
}

/** Portal do Stripe: trocar de plano, atualizar cartão, ver faturas ou cancelar. */
export async function openPortalAction() {
  await requireUser();
  if (!isPaymentsConfigured()) redirect("/assinatura?erro=pagamentos");
  const ent = await getEntitlements();
  if (!ent?.customerId) redirect("/assinatura?erro=sem-assinatura");

  let url: string | null = null;
  try {
    const session = await getStripe().billingPortal.sessions.create({
      customer: ent.customerId,
      return_url: `${getSiteUrl()}/assinatura`,
      locale: "pt-BR",
    });
    url = session.url;
  } catch (err) {
    console.error("[portal]", err instanceof Error ? err.message : err);
  }
  if (!url) redirect("/assinatura?erro=portal");
  redirect(url);
}
