/**
 * Configuração PÚBLICA do Supabase (URL e chave anon). A chave anon é feita para
 * ir ao navegador: a proteção dos dados vem das regras de RLS no banco.
 * Retorna null quando o Supabase ainda não foi configurado.
 */
export function getSupabasePublicConfig() {
  const url = normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

/**
 * Aceita a URL do projeto mesmo colada com caminho (ex.: ".../rest/v1/") ou barra no fim
 * e devolve só a origem (https://projeto.supabase.co). O cliente do Supabase acrescenta
 * /auth/v1 e /rest/v1 sozinho; com caminho extra, toda chamada daria 404.
 * Valor inválido = Supabase tratado como não configurado.
 */
export function normalizeSupabaseUrl(raw: string | undefined | null) {
  const value = raw?.trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (url.protocol !== "https:" && !(local && url.protocol === "http:")) return null;
    if (url.username || url.password) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export const isSupabaseConfigured = () => getSupabasePublicConfig() !== null;

/**
 * Cookies da sessão: HttpOnly (JavaScript da página não lê o token), Secure em produção
 * (só via HTTPS) e SameSite=Lax (não vão em POST vindo de outro site).
 * Pode ser HttpOnly porque o NEXUS só usa o Supabase no servidor.
 */
export const AUTH_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};
