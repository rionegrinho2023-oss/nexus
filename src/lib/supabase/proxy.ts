import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE_OPTIONS, getSupabasePublicConfig } from "./config";
import { isAdminPath, isAuthPath, isProtectedPath, safeNextPath } from "@/lib/auth/paths";

/**
 * Renova a sessão do Supabase a cada requisição e faz o redirecionamento
 * otimista (sem sessão -> /login). A checagem definitiva acontece no servidor
 * (DAL) e no banco (RLS); isto aqui é só conveniência.
 */
export async function updateSession(request: NextRequest) {
  const config = getSupabasePublicConfig();
  const { pathname, search } = request.nextUrl;

  if (!config) {
    if (isProtectedPath(pathname)) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.search = "";
      return NextResponse.redirect(url);
    }
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(config.url, config.anonKey, {
    cookieOptions: AUTH_COOKIE_OPTIONS,
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  // getUser() valida o token no servidor de autenticação (não confia só no cookie).
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user && isProtectedPath(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(safeNextPath(pathname + search))}`;
    return redirectKeepingCookies(url, response);
  }

  // Verificação em duas etapas pendente: nada além da tela do código.
  if (user && pathname !== "/verificar" && (isProtectedPath(pathname) || isAuthPath(pathname))) {
    const { data: level } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (level?.nextLevel === "aal2" && level.currentLevel !== "aal2") {
      const url = request.nextUrl.clone();
      url.pathname = "/verificar";
      url.search = isProtectedPath(pathname) ? `?next=${encodeURIComponent(safeNextPath(pathname + search))}` : "";
      return redirectKeepingCookies(url, response);
    }
  }

  // /admin: quem não tem papel de admin recebe 404 já aqui. A página exige também
  // as 2 etapas e o banco confere de novo em cada consulta.
  if (user && isAdminPath(pathname)) {
    const { data: isAdmin, error } = await supabase.rpc("has_admin_role");
    if (error || isAdmin !== true) {
      const url = request.nextUrl.clone();
      url.pathname = "/__nao-encontrado";
      url.search = "";
      const res = NextResponse.rewrite(url);
      response.cookies.getAll().forEach((c) => res.cookies.set(c));
      return res;
    }
  }

  if (user && isAuthPath(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return redirectKeepingCookies(url, response);
  }

  return response;
}

function redirectKeepingCookies(url: URL, from: NextResponse) {
  const res = NextResponse.redirect(url);
  from.cookies.getAll().forEach((c) => res.cookies.set(c));
  return res;
}
