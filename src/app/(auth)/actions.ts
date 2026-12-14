"use server";

import { redirect } from "next/navigation";
import { getSiteUrl } from "@/lib/auth/dal";
import { safeNextPath } from "@/lib/auth/paths";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { recordSecurityEvent } from "@/lib/security/audit";
import { allowAll, TOO_MANY } from "@/lib/security/rate-limit";
import { getRequestMeta } from "@/lib/security/request";
import {
  forgotPasswordSchema,
  mfaCodeSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
  toFieldErrors,
  type FormState,
} from "@/lib/validation/auth";

const NOT_CONFIGURED: FormState = { error: "O login ainda não está ativo neste ambiente." };
const GENERIC: FormState = { error: "Não foi possível concluir agora. Tente de novo em instantes." };

/** Registra só o tipo do erro do Supabase Auth nos logs do servidor (sem e-mail, senha ou mensagem). */
function logAuthError(where: string, error: { status?: number; code?: string; name?: string }) {
  console.error(`[auth:${where}]`, { status: error.status ?? null, code: error.code ?? null, name: error.name ?? null });
}

export async function signInAction(_: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) return NOT_CONFIGURED;
  const parsed = signInSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  // Limite próprio por IP e por e-mail (o do Supabase vê só o IP do servidor).
  const { ip } = await getRequestMeta();
  if (!(await allowAll([["login_ip", ip], ["login_email", parsed.data.email]]))) {
    await recordSecurityEvent("login.blocked", null);
    return { error: TOO_MANY };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.code === "email_not_confirmed") return { error: "Confirme seu e-mail antes de entrar. Veja sua caixa de entrada." };
    await recordSecurityEvent("login.failure", null);
    if (error.status === 429) return { error: TOO_MANY };
    // Mensagem genérica: não revela se o e-mail existe.
    return { error: "E-mail ou senha inválidos." };
  }
  await recordSecurityEvent("login.success", data.user?.id ?? null);

  const next = safeNextPath(formData.get("next"));
  // Com verificação em duas etapas ativa, falta o código do app autenticador.
  const { data: level } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (level?.nextLevel === "aal2" && level.currentLevel !== "aal2") redirect(`/verificar?next=${encodeURIComponent(next)}`);
  redirect(next);
}

export async function signUpAction(_: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) return NOT_CONFIGURED;
  const parsed = signUpSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
    plan: formData.get("plan") || undefined,
  });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  const { fullName, email, password, plan } = parsed.data;
  const { ip } = await getRequestMeta();
  if (!(await allowAll([["signup_ip", ip]]))) return { error: TOO_MANY };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${getSiteUrl()}/auth/confirm?next=/dashboard`,
      // Só dados de perfil. Papel (admin) NUNCA vem do cliente: o banco ignora.
      data: { full_name: fullName, plan_intent: plan ?? null },
    },
  });
  if (error) {
    if (error.code === "weak_password") return { fieldErrors: { password: ["Senha fraca ou muito comum. Escolha outra."] } };
    if (error.code === "email_address_invalid") return { fieldErrors: { email: ["Use um e-mail válido."] } };
    if (error.status === 429) return { error: TOO_MANY };
    logAuthError("signup", error);
    if (error.code === "email_address_not_authorized") {
      return { error: "O envio de e-mails do site ainda não foi configurado. Avise o suporte." };
    }
    return GENERIC;
  }
  if (data.user?.id) await recordSecurityEvent("signup", data.user.id);
  // Com confirmação de e-mail ligada, não há sessão ainda.
  if (data.session) redirect("/dashboard");
  return { ok: true, message: "Conta criada. Enviamos um link de confirmação para o seu e-mail." };
}

export async function forgotPasswordAction(_: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) return NOT_CONFIGURED;
  const parsed = forgotPasswordSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  const { ip } = await getRequestMeta();
  if (!(await allowAll([["recover_ip", ip], ["recover_email", parsed.data.email]]))) return { error: TOO_MANY };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${getSiteUrl()}/auth/confirm?next=/redefinir-senha`,
  });
  if (error?.status === 429) return { error: TOO_MANY };
  if (error) logAuthError("forgot-password", error);
  if (!error) await recordSecurityEvent("password.reset_requested", null);
  // Mesma resposta exista ou não a conta.
  return { ok: true, message: "Se houver uma conta com esse e-mail, você vai receber um link para criar uma nova senha." };
}

export async function resetPasswordAction(_: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) return NOT_CONFIGURED;
  const parsed = resetPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Seu link expirou. Peça um novo em Recuperar senha." };
  if (!(await allowAll([["password_user", auth.user.id]]))) return { error: TOO_MANY };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "insufficient_aal") return { error: "Confirme o código das 2 etapas antes de trocar a senha." };
    if (error.code === "same_password") return { fieldErrors: { password: ["Use uma senha diferente da anterior."] } };
    if (error.code === "weak_password") return { fieldErrors: { password: ["Senha fraca ou muito comum. Escolha outra."] } };
    logAuthError("reset-password", error);
    return GENERIC;
  }
  await recordSecurityEvent("password.reset", auth.user.id);
  // Encerra as outras sessões abertas (quem pegou a senha antiga sai).
  await supabase.auth.signOut({ scope: "others" });
  redirect("/dashboard?senha=alterada");
}

export async function signOutAction() {
  if (isSupabaseConfigured()) {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    await supabase.auth.signOut();
    if (data.user) await recordSecurityEvent("logout", data.user.id);
  }
  redirect("/");
}

/** Segunda etapa do login: código do app autenticador. */
export async function verifyMfaLoginAction(_: FormState, formData: FormData): Promise<FormState> {
  if (!isSupabaseConfigured()) return NOT_CONFIGURED;
  const parsed = mfaCodeSchema.safeParse({ code: formData.get("code") ?? "" });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");
  if (!(await allowAll([["mfa_user", auth.user.id]]))) return { error: TOO_MANY };

  const { data: factors } = await supabase.auth.mfa.listFactors();
  const factor = factors?.totp?.[0];
  if (!factor) redirect(safeNextPath(formData.get("next")));

  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: parsed.data.code });
  if (error) {
    await recordSecurityEvent("mfa.failure", auth.user.id);
    if (error.status === 429) return { error: TOO_MANY };
    return { fieldErrors: { code: ["Código incorreto ou vencido. Confira o app e tente de novo."] } };
  }
  await recordSecurityEvent("mfa.verified", auth.user.id);
  redirect(safeNextPath(formData.get("next")));
}
