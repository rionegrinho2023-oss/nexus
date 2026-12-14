"use server";

import { revalidatePath } from "next/cache";
import { hasAdminRole, requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { recordSecurityEvent } from "@/lib/security/audit";
import { allowAll, TOO_MANY } from "@/lib/security/rate-limit";
import { mfaCodeSchema, toFieldErrors, type FormState } from "@/lib/validation/auth";

export type EnrollState = FormState & { factorId?: string; qr?: string; secret?: string };

/** Começa a ativação: cria o fator TOTP e devolve o QR code para o app autenticador. */
export async function startMfaEnrollAction(): Promise<EnrollState> {
  await requireUser();
  const supabase = await createClient();
  // Remove tentativas anteriores não concluídas (senão o Supabase recusa um novo fator).
  const { data: list } = await supabase.auth.mfa.listFactors();
  if (list?.totp?.length) return { error: "A verificação em duas etapas já está ativa." };
  for (const f of list?.all ?? []) {
    if (f.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "NEXUS", issuer: "NEXUS" });
  if (error || !data) {
    console.error("[mfa] enroll:", error?.code ?? error?.message);
    return { error: "Não foi possível iniciar agora. Confira se a verificação em duas etapas (TOTP) está ligada no Supabase." };
  }
  const svg = data.totp.qr_code;
  const qr = svg.startsWith("data:") ? svg : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return { factorId: data.id, qr, secret: data.totp.secret };
}

/** Confirma a ativação com o primeiro código do app. A sessão passa a ser verificada (aal2). */
export async function confirmMfaEnrollAction(prev: EnrollState, formData: FormData): Promise<EnrollState> {
  const user = await requireUser();
  const parsed = mfaCodeSchema.safeParse({ code: formData.get("code") ?? "" });
  if (!parsed.success) return { ...prev, error: undefined, fieldErrors: toFieldErrors(parsed.error) };
  if (!prev.factorId) return { error: "Comece a ativação de novo." };
  if (!(await allowAll([["mfa_user", user.id]]))) return { ...prev, fieldErrors: undefined, error: TOO_MANY };

  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: prev.factorId, code: parsed.data.code });
  if (error) {
    await recordSecurityEvent("mfa.failure", user.id);
    return { ...prev, error: undefined, fieldErrors: { code: ["Código incorreto ou vencido. Confira o app e tente de novo."] } };
  }
  await recordSecurityEvent("mfa.enrolled", user.id);
  revalidatePath("/configuracoes");
  return { ok: true, message: "Verificação em duas etapas ativada. No próximo login, o NEXUS vai pedir o código." };
}

/** Desativa (exige estar numa sessão verificada; o Supabase também exige). */
export async function disableMfaAction(): Promise<FormState> {
  const user = await requireUser();
  if (await hasAdminRole()) return { error: "Contas de administrador precisam manter a verificação em duas etapas." };
  const supabase = await createClient();
  const { data: level } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (level?.currentLevel !== "aal2") return { error: "Entre de novo com o código para poder desativar." };
  const { data: list } = await supabase.auth.mfa.listFactors();
  for (const f of list?.all ?? []) {
    const { error } = await supabase.auth.mfa.unenroll({ factorId: f.id });
    if (error) return { error: "Não foi possível desativar agora. Tente de novo." };
  }
  await recordSecurityEvent("mfa.disabled", user.id);
  revalidatePath("/configuracoes");
  return { ok: true, message: "Verificação em duas etapas desativada." };
}
