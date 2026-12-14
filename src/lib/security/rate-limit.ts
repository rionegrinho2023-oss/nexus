import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { MemoryLimiter, RATE_RULES, rateKey, type RateScope } from "./rate-limit-core";

const memory = new MemoryLimiter();

/**
 * Conta uma tentativa. Devolve false quando passou do limite.
 * Usa o banco (vale para todas as instâncias); sem banco, usa a memória do servidor.
 */
export async function allowAttempt(scope: RateScope, identifier: string | null | undefined) {
  if (!identifier) return true;
  const rule = RATE_RULES[scope];
  const key = rateKey(scope, identifier);
  try {
    const { data, error } = await createAdminClient().rpc("hit_rate_limit", {
      p_key: key,
      p_limit: rule.limit,
      p_window_seconds: rule.windowSeconds,
    });
    if (!error && typeof data === "boolean") return data;
    if (error) console.error("[rate-limit]", error.message);
  } catch {
    // Chave de serviço ausente: cai para a memória.
  }
  return memory.hit(key, rule);
}

/** Todas as regras precisam deixar passar (ex.: por IP E por e-mail). Conta em todas. */
export async function allowAll(checks: [RateScope, string | null | undefined][]) {
  const results = await Promise.all(checks.map(([scope, id]) => allowAttempt(scope, id)));
  return results.every(Boolean);
}

export const TOO_MANY = "Muitas tentativas. Aguarde alguns minutos e tente de novo.";
