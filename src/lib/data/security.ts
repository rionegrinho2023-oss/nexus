import "server-only";
import { requireAdmin } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { ADMIN_PAGE_SIZE } from "./admin";

export type SecurityEventRow = { id: number; user_id: string | null; event: string; ip: string | null; user_agent: string | null; created_at: string };

export const SECURITY_EVENT_LABEL: Record<string, string> = {
  "login.success": "Login",
  "login.failure": "Senha errada no login",
  "login.blocked": "Login bloqueado (muitas tentativas)",
  logout: "Saiu da conta",
  signup: "Conta criada",
  "password.reset_requested": "Pediu link de nova senha",
  "password.reset": "Criou nova senha pelo link",
  "password.change": "Trocou a senha",
  "password.change_failed": "Senha atual errada ao trocar",
  "mfa.enrolled": "Ativou 2 etapas",
  "mfa.disabled": "Desativou 2 etapas",
  "mfa.verified": "Código das 2 etapas confirmado",
  "mfa.failure": "Código das 2 etapas errado",
  "account.deleted": "Conta excluída",
};

/** Atividade de segurança da própria conta (RLS: só as linhas da pessoa). */
export async function listMySecurityEvents(userId: string, limit = 10) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("security_events")
    .select("id, user_id, event, ip, user_agent, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return { events: (data ?? []) as SecurityEventRow[], failed: Boolean(error) };
}

/** Todos os eventos (admin verificado em 2 etapas). */
export async function listSecurityEvents(page: number, event?: string) {
  await requireAdmin();
  const supabase = await createClient();
  const from = (page - 1) * ADMIN_PAGE_SIZE;
  let query = supabase
    .from("security_events")
    .select("id, user_id, event, ip, user_agent, created_at")
    .order("created_at", { ascending: false })
    .range(from, from + ADMIN_PAGE_SIZE);
  if (event && event in SECURITY_EVENT_LABEL) query = query.eq("event", event);
  const { data, error } = await query;
  const rows = (data ?? []) as SecurityEventRow[];
  return { events: rows.slice(0, ADMIN_PAGE_SIZE), hasMore: rows.length > ADMIN_PAGE_SIZE, failed: Boolean(error) };
}

/** "Chrome no Windows" a partir do user agent, só para leitura humana. */
export function describeDevice(ua: string | null) {
  if (!ua) return "Dispositivo desconhecido";
  const browser = /Edg\//.test(ua) ? "Edge" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Navegador";
  const os = /iPhone|iPad/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "";
  return os ? `${browser} no ${os}` : browser;
}
