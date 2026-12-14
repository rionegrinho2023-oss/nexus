/** Rotas que exigem login. */
export const PROTECTED_PREFIXES = [
  "/dashboard",
  "/marketplace",
  "/produtos",
  "/studio",
  "/autopilot",
  "/radar",
  "/videos",
  "/vitrine",
  "/video-ia",
  "/laboratorio",
  "/analytics",
  "/favoritos",
  "/projetos",
  "/configuracoes",
  "/assinatura",
  "/admin",
  "/redefinir-senha",
  "/verificar",
] as const;

/** Telas de login/cadastro: quem já está logado vai para o dashboard. */
export const AUTH_PATHS = ["/login", "/cadastro", "/recuperar-senha"] as const;

const matches = (pathname: string, prefix: string) => pathname === prefix || pathname.startsWith(prefix + "/");

export const isProtectedPath = (pathname: string) => PROTECTED_PREFIXES.some((p) => matches(pathname, p));
export const isAdminPath = (pathname: string) => matches(pathname, "/admin");
export const isAuthPath = (pathname: string) => AUTH_PATHS.some((p) => matches(pathname, p));

/**
 * Aceita só caminhos internos (evita "open redirect" para sites externos).
 * Qualquer coisa suspeita vira /dashboard.
 */
export function safeNextPath(next: unknown, fallback = "/dashboard"): string {
  if (typeof next !== "string" || next.length === 0 || next.length > 512) return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f\\]/.test(next)) return fallback;
  try {
    const url = new URL(next, "http://nexus.local");
    if (url.origin !== "http://nexus.local") return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
