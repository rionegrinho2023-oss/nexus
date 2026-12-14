import "server-only";
import { AI_DAILY_LIMIT } from "@/config/ai";
import { createClient } from "@/lib/supabase/server";

export type QuotaKind = "studio" | "autopilot" | "produto" | "vitrine";

/** Reserva 1 uso de IA no banco. O limite é checado lá, não no navegador. */
export async function takeAiQuota(kind: QuotaKind): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ai_take_quota", { p_kind: kind });
  if (error) return { ok: false, error: "Não foi possível verificar seu limite de uso. Tente de novo." };
  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.allowed) {
    return { ok: false, error: `Você chegou ao limite de ${row?.daily_limit ?? AI_DAILY_LIMIT} usos da IA nas últimas 24 horas. Tente mais tarde.` };
  }
  return { ok: true };
}

/** Quantos usos o usuário fez nas últimas 24 h (só leitura, via RLS). */
export async function getAiUsageToday(userId: string) {
  const supabase = await createClient();
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count } = await supabase.from("ai_usage").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("created_at", since);
  return count ?? 0;
}
