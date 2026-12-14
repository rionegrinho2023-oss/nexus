import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/auth/paths";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

const ALLOWED: EmailOtpType[] = ["signup", "recovery", "email", "invite", "email_change", "magiclink"];

/**
 * Recebe os links enviados por e-mail (confirmação de conta e recuperação de senha).
 * Aceita os dois formatos do Supabase:
 * - token_hash + type: modelo de e-mail personalizado (exige SMTP próprio);
 * - code: modelo padrão ({{ .ConfirmationURL }}), em que o Supabase já validou o link
 *   e devolve um código para trocar pela sessão (fluxo PKCE).
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const code = searchParams.get("code");
  const type = searchParams.get("type") as EmailOtpType | null;
  const requestedNext = searchParams.get("next");
  const isRecovery = type === "recovery" || requestedNext === "/redefinir-senha";
  const next = safeNextPath(requestedNext, isRecovery ? "/redefinir-senha" : "/dashboard");

  const toLogin = (erro: string) => {
    const url = new URL("/login", request.url);
    url.searchParams.set("erro", erro);
    return NextResponse.redirect(url);
  };

  // Link vencido ou já usado: o Supabase volta com error/error_code na URL.
  if (!isSupabaseConfigured() || searchParams.get("error") || searchParams.get("error_code")) {
    return toLogin("link");
  }

  const supabase = await createClient();

  if (code) {
    if (code.length > 512) return toLogin("link");
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, request.url));
    // O Supabase só gera o código depois de validar o link, então a conta já foi confirmada.
    // A troca falha quando o link é aberto em outro navegador ou aparelho (o par do código
    // fica no navegador em que a pessoa se cadastrou ou pediu a nova senha).
    return toLogin(isRecovery ? "recuperacao" : "confirmado");
  }

  if (!tokenHash || !type || !ALLOWED.includes(type)) return toLogin("link");
  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  if (error) return toLogin("link");
  return NextResponse.redirect(new URL(next, request.url));
}
