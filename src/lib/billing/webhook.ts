import "server-only";
import type Stripe from "stripe";
import { PLANS, TRIAL_VIDEOS } from "@/config/plans";
import { createAdminClient } from "@/lib/supabase/admin";
import { allowanceForInvoice, invoiceRefillsCredits, mapStripeStatus, planFromPrice, toIso } from "./map";
import { getStripe, stripePrices } from "./stripe";

/**
 * Processa eventos do Stripe. Sempre busca a assinatura atualizada no Stripe
 * (eventos podem chegar fora de ordem) e grava com a chave de serviço.
 * Tudo é idempotente: o mesmo evento pode chegar mais de uma vez.
 */
export async function handleStripeEvent(event: Stripe.Event) {
  const db = createAdminClient();

  const { data: seen } = await db.from("stripe_events").select("id").eq("id", event.id).maybeSingle();
  if (seen) return "duplicado";

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object;
      if (session.mode !== "subscription" || !session.subscription) break;
      const userId = session.client_reference_id;
      const customerId = typeof session.customer === "string" ? session.customer : session.customer?.id;
      if (userId && customerId) await saveCustomer(userId, customerId);
      await syncSubscription(typeof session.subscription === "string" ? session.subscription : session.subscription.id);
      break;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      await syncSubscription(event.data.object.id);
      break;
    case "invoice.paid":
    case "invoice.payment_failed":
      await handleInvoice(event.data.object, event.type === "invoice.paid");
      break;
    default:
      return "ignorado";
  }

  const { error } = await db.from("stripe_events").insert({ id: event.id, type: event.type });
  if (error && error.code !== "23505") throw new Error(`stripe_events: ${error.message}`);
  return "processado";
}

async function saveCustomer(userId: string, customerId: string) {
  const db = createAdminClient();
  const { error } = await db
    .from("billing_customers")
    .upsert({ user_id: userId, stripe_customer_id: customerId }, { onConflict: "user_id", ignoreDuplicates: true });
  if (error) throw new Error(`billing_customers: ${error.message}`);
}

async function userIdFor(sub: Stripe.Subscription) {
  const fromMeta = sub.metadata?.user_id;
  if (fromMeta && /^[0-9a-f-]{36}$/i.test(fromMeta)) return fromMeta;
  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const { data } = await createAdminClient().from("billing_customers").select("user_id").eq("stripe_customer_id", customerId).maybeSingle();
  return (data as { user_id: string } | null)?.user_id ?? null;
}

/** Busca a assinatura no Stripe e grava o estado atual. Devolve o usuário e o plano. */
export async function syncSubscription(subscriptionId: string) {
  const sub = await getStripe().subscriptions.retrieve(subscriptionId);
  const userId = await userIdFor(sub);
  if (!userId) throw new Error(`Assinatura ${sub.id} sem usuário associado`);

  const item = sub.items.data[0];
  const plan = planFromPrice(item?.price?.id, stripePrices());
  if (!plan) throw new Error(`Preço ${item?.price?.id ?? "?"} não corresponde a nenhum plano`);

  const customerId = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  await saveCustomer(userId, customerId);

  const { error } = await createAdminClient()
    .from("subscriptions")
    .upsert(
      {
        user_id: userId,
        plan_id: plan,
        status: mapStripeStatus(sub.status),
        current_period_start: toIso(item?.current_period_start),
        current_period_end: toIso(item?.current_period_end),
        cancel_at_period_end: sub.cancel_at_period_end,
        provider: "stripe",
        provider_customer_id: customerId,
        provider_subscription_id: sub.id,
      },
      { onConflict: "provider_subscription_id" },
    );
  if (error) throw new Error(`subscriptions: ${error.message}`);
  return { userId, plan, status: mapStripeStatus(sub.status) };
}

async function handleInvoice(invoice: Stripe.Invoice, paid: boolean) {
  const subRef = invoice.parent?.subscription_details?.subscription;
  if (!subRef || !invoice.id) return; // fatura avulsa: não é do NEXUS
  const { userId, plan, status } = await syncSubscription(typeof subRef === "string" ? subRef : subRef.id);
  const db = createAdminClient();

  const { data: subRow } = await db.from("subscriptions").select("id").eq("provider_subscription_id", typeof subRef === "string" ? subRef : subRef.id).maybeSingle();

  const { error: payErr } = await db.from("payments").upsert(
    {
      user_id: userId,
      subscription_id: (subRow as { id: string } | null)?.id ?? null,
      amount_cents: paid ? invoice.amount_paid : invoice.amount_due,
      currency: invoice.currency,
      status: paid ? "succeeded" : "failed",
      provider: "stripe",
      provider_payment_id: invoice.id,
    },
    { onConflict: "provider_payment_id" },
  );
  if (payErr) throw new Error(`payments: ${payErr.message}`);

  if (paid && invoiceRefillsCredits(invoice.billing_reason)) {
    const monthly = PLANS.find((p) => p.id === plan)?.videoGenerationsPerMonth ?? 0;
    // No teste grátis (fatura de R$ 0) libera só os vídeos do teste; o resto vem com o 1º pagamento.
    const { target, trial } = allowanceForInvoice(status, monthly, TRIAL_VIDEOS);
    const { error } = await db.rpc("apply_plan_allowance", {
      p_user: userId,
      p_target: target,
      p_reason: trial ? `Teste grátis do plano ${plan.toUpperCase()}` : `Vídeos do plano ${plan.toUpperCase()}`,
      p_key: `invoice:${invoice.id}`,
    });
    if (error) throw new Error(`apply_plan_allowance: ${error.message}`);
  }
}
