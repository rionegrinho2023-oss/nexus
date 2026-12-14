import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabasePublicConfig } from "./config";

/** Cliente sem sessão (papel anon). Usado só pela rota pública de links rastreáveis. */
let client: SupabaseClient | null = null;

export function createAnonClient() {
  const config = getSupabasePublicConfig();
  if (!config) return null;
  client ??= createClient(config.url, config.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return client;
}
