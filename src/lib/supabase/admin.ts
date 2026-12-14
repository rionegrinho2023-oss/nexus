import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "@/lib/env.server";
import { normalizeSupabaseUrl } from "./config";

/**
 * Cliente com a chave de serviço: IGNORA o RLS. Use só em código do servidor que
 * não depende do usuário logado (webhook do Stripe, etapas do vídeo de IA e registro
 * de segurança) e sempre com filtros explícitos.
 */
let client: SupabaseClient | null = null;

export function createAdminClient() {
  const url = normalizeSupabaseUrl(env.NEXT_PUBLIC_SUPABASE_URL);
  const key = env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) throw new Error("Supabase service role não configurada");
  client ??= createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return client;
}
