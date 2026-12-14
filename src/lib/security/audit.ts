import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { getRequestMeta } from "./request";

export type SecurityEvent =
  | "login.success"
  | "login.failure"
  | "login.blocked"
  | "logout"
  | "signup"
  | "password.reset_requested"
  | "password.reset"
  | "password.change"
  | "password.change_failed"
  | "mfa.enrolled"
  | "mfa.disabled"
  | "mfa.verified"
  | "mfa.failure"
  | "account.deleted";

/** Grava um evento de segurança. Nunca derruba a tela se o registro falhar. Não grava senha nem código. */
export async function recordSecurityEvent(event: SecurityEvent, userId: string | null) {
  try {
    const { ip, userAgent } = await getRequestMeta();
    const { error } = await createAdminClient().rpc("record_security_event", {
      p_user: userId,
      p_event: event,
      p_ip: ip,
      p_user_agent: userAgent,
    });
    if (error) console.error("[security-event]", error.message);
  } catch {
    // Sem chave de serviço (ambiente de teste): segue sem registrar.
  }
}
