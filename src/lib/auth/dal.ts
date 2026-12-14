import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

/**
 * Data Access Layer: TODA checagem de identidade e permissão passa por aqui,
 * no servidor. Nada no frontend decide se alguém está logado ou é admin.
 */
export type AuthState = {
  user: { id: string; email: string } | null;
  /** Nível da sessão: aal2 = passou pela verificação em duas etapas. */
  aal: "aal1" | "aal2" | null;
  /** Tem 2 etapas ativas, mas ainda não digitou o código nesta sessão. */
  mfaPending: boolean;
  hasMfa: boolean;
};

export const getAuthState = cache(async (): Promise<AuthState> => {
  // Páginas com dados de usuário são sempre renderizadas na hora (nunca em cache estático).
  await connection();
  const empty: AuthState = { user: null, aal: null, mfaPending: false, hasMfa: false };
  if (!isSupabaseConfigured()) return empty;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return empty;
  const { data: level } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const aal = level?.currentLevel === "aal2" ? "aal2" : "aal1";
  const hasMfa = level?.nextLevel === "aal2";
  return { user: { id: data.user.id, email: data.user.email ?? "" }, aal, hasMfa, mfaPending: hasMfa && aal !== "aal2" };
});

/** Usuário logado e já verificado (quem tem 2 etapas e não digitou o código conta como deslogado). */
export const getCurrentUser = cache(async () => {
  const state = await getAuthState();
  return state.mfaPending ? null : state.user;
});

export async function requireUser() {
  const state = await getAuthState();
  if (!state.user) redirect("/login");
  if (state.mfaPending) redirect("/verificar");
  return state.user;
}

/** Admin de verdade: papel de admin E sessão verificada em duas etapas (o banco confere o mesmo). */
export const isCurrentUserAdmin = cache(async () => {
  const user = await getCurrentUser();
  if (!user) return false;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("is_admin");
  return !error && data === true;
});

/** Tem papel de admin (mesmo sem 2 etapas). Só para orientar; não libera dado nenhum. */
export const hasAdminRole = cache(async () => {
  const user = await getCurrentUser();
  if (!user) return false;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("has_admin_role");
  return !error && data === true;
});

/**
 * Área admin: quem não é admin recebe 404 (não revelamos que a área existe).
 * Admin sem verificação em duas etapas vai para Configurações ativar.
 */
export async function requireAdmin() {
  const user = await requireUser();
  if (await isCurrentUserAdmin()) return user;
  if (await hasAdminRole()) redirect("/configuracoes?mfa=obrigatorio#seguranca");
  notFound();
}

/** URL pública do site, usada nos links de e-mail. Nunca vem do cabeçalho Host. */
export function getSiteUrl() {
  const url = process.env.NEXT_PUBLIC_SITE_URL;
  if (url) return url.replace(/\/$/, "");
  if (process.env.NODE_ENV === "production") throw new Error("Defina NEXT_PUBLIC_SITE_URL em produção.");
  return "http://localhost:3000";
}
