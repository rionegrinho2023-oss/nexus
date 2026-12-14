import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { AUTH_COOKIE_OPTIONS, getSupabasePublicConfig } from "./config";

/**
 * Cliente Supabase do servidor, com a sessão do usuário (cookies).
 * Respeita RLS: só enxerga o que o usuário logado pode ver.
 */
export async function createClient() {
  const config = getSupabasePublicConfig();
  if (!config) throw new Error("Supabase não configurado");
  const cookieStore = await cookies();

  return createServerClient(config.url, config.anonKey, {
    cookieOptions: AUTH_COOKIE_OPTIONS,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Chamado de um Server Component: o proxy já renova a sessão.
        }
      },
    },
  });
}
