import { NextResponse } from "next/server";
import { env, integrations } from "@/lib/env.server";
import { getStripe } from "@/lib/billing/stripe";
import { handleStripeEvent } from "@/lib/billing/webhook";

/**
 * Webhook do Stripe. Só aceita eventos com assinatura válida (STRIPE_WEBHOOK_SECRET).
 * Configure no Stripe o endpoint https://SEU_SITE/api/stripe/webhook com os eventos:
 * checkout.session.completed, customer.subscription.created/updated/deleted,
 * invoice.paid e invoice.payment_failed.
 */
export async function POST(request: Request) {
  if (!integrations.payments || !env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json({ error: "Pagamentos não configurados" }, { status: 503 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Assinatura ausente" }, { status: 400 });

  const body = await request.text();
  if (body.length > 1_000_000) return NextResponse.json({ error: "Corpo grande demais" }, { status: 413 });

  let event;
  try {
    event = await getStripe().webhooks.constructEventAsync(body, signature, env.STRIPE_WEBHOOK_SECRET);
  } catch {
    return NextResponse.json({ error: "Assinatura inválida" }, { status: 400 });
  }

  try {
    const result = await handleStripeEvent(event);
    return NextResponse.json({ received: true, result });
  } catch (err) {
    // 500 faz o Stripe tentar de novo mais tarde. Não devolvemos detalhes internos.
    console.error("[stripe-webhook]", event.type, event.id, err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Falha ao processar" }, { status: 500 });
  }
}
