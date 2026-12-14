import "server-only";
import { createClient } from "@/lib/supabase/server";

export type PaymentRow = { id: string; amount_cents: number; currency: string; status: string; created_at: string };
export type CreditTxRow = { id: number; amount: number; kind: string; reason: string; balance_after: number; created_at: string };

/** Saldo, pagamentos e extrato de créditos do usuário logado (RLS + filtro por user_id). */
export async function getBillingData(userId: string) {
  const supabase = await createClient();
  const [credits, payments, txs] = await Promise.all([
    supabase.from("credits").select("balance").eq("user_id", userId).maybeSingle(),
    supabase.from("payments").select("id, amount_cents, currency, status, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(12),
    supabase
      .from("credit_transactions")
      .select("id, amount, kind, reason, balance_after, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);
  return {
    balance: (credits.data?.balance as number | undefined) ?? 0,
    payments: (payments.data ?? []) as PaymentRow[],
    transactions: (txs.data ?? []) as CreditTxRow[],
    failed: Boolean(credits.error || payments.error || txs.error),
  };
}
