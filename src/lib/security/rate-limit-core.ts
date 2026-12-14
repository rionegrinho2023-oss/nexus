/** Parte pura do limite de tentativas (sem servidor), usada como reserva e nos testes. */
import { createHash } from "node:crypto";

export type RateRule = { limit: number; windowSeconds: number };

/** Regras de cada tela. Valores pensados para pessoas reais, não para robôs. */
export const RATE_RULES = {
  login_ip: { limit: 20, windowSeconds: 15 * 60 },
  login_email: { limit: 8, windowSeconds: 15 * 60 },
  signup_ip: { limit: 5, windowSeconds: 60 * 60 },
  recover_ip: { limit: 5, windowSeconds: 60 * 60 },
  recover_email: { limit: 3, windowSeconds: 60 * 60 },
  password_user: { limit: 5, windowSeconds: 15 * 60 },
  mfa_user: { limit: 8, windowSeconds: 15 * 60 },
  viral_import_user: { limit: 10, windowSeconds: 60 * 60 },
} as const satisfies Record<string, RateRule>;

export type RateScope = keyof typeof RATE_RULES;

/** Chave sem dado pessoal em texto: escopo + SHA-256 do e-mail/IP/usuário. */
export function rateKey(scope: RateScope, identifier: string) {
  return `${scope}:${createHash("sha256").update(identifier.trim().toLowerCase()).digest("hex")}`;
}

/** Contador em memória: reserva quando o banco não está disponível (vale por instância do servidor). */
export class MemoryLimiter {
  private hits = new Map<string, { start: number; count: number }>();

  hit(key: string, rule: RateRule, now = Date.now()) {
    const current = this.hits.get(key);
    if (!current || now - current.start > rule.windowSeconds * 1000) {
      this.hits.set(key, { start: now, count: 1 });
      if (this.hits.size > 10_000) this.prune(now);
      return true;
    }
    current.count += 1;
    return current.count <= rule.limit;
  }

  private prune(now: number) {
    for (const [k, v] of this.hits) if (now - v.start > 24 * 60 * 60 * 1000) this.hits.delete(k);
  }
}
