"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { recordSecurityEvent } from "@/lib/security/audit";
import { allowAll, TOO_MANY } from "@/lib/security/rate-limit";
import { redirect } from "next/navigation";
import { getEntitlements } from "@/lib/billing/access";
import { hasAdminRole } from "@/lib/auth/dal";
import { createAdminClient } from "@/lib/supabase/admin";
import { changePasswordSchema, deleteAccountSchema, profileSchema, toFieldErrors, type FormState } from "@/lib/validation/auth";

export async function updateProfileAction(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = profileSchema.safeParse({ fullName: formData.get("fullName") });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  const supabase = await createClient();
  // O banco só deixa o usuário alterar full_name e avatar_url do próprio perfil.
  const { error } = await supabase.from("profiles").update({ full_name: parsed.data.fullName }).eq("id", user.id);
  if (error) return { error: "Não foi possível salvar. Tente de novo." };

  revalidatePath("/", "layout");
  return { ok: true, message: "Nome atualizado." };
}

export async function changePasswordAction(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  if (!(await allowAll([["password_user", user.id]]))) return { error: TOO_MANY };

  const supabase = await createClient();
  // Confirma a senha atual sem trocar a sessão (a sessão atual pode estar em 2 etapas).
  const { data: ok, error: checkError } = await supabase.rpc("verify_current_password", { p_password: parsed.data.currentPassword });
  if (checkError?.message.includes("rate_limited")) return { error: TOO_MANY };
  if (checkError || ok !== true) {
    await recordSecurityEvent("password.change_failed", user.id);
    return { fieldErrors: { currentPassword: ["Senha atual incorreta."] } };
  }

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "weak_password") return { fieldErrors: { password: ["Senha fraca ou muito comum. Escolha outra."] } };
    if (error.code === "same_password") return { fieldErrors: { password: ["Use uma senha diferente da atual."] } };
    if (error.code === "insufficient_aal") return { error: "Confirme o código das 2 etapas antes de trocar a senha." };
    return { error: "Não foi possível alterar a senha. Tente de novo." };
  }
  await recordSecurityEvent("password.change", user.id);
  // Encerra as outras sessões abertas.
  await supabase.auth.signOut({ scope: "others" });
  return { ok: true, message: "Senha alterada. As outras sessões abertas foram encerradas." };
}

/**
 * Exclui a conta e todos os dados dela (projetos, favoritos, vídeos, créditos...).
 * Exige a senha atual. Com assinatura ativa, primeiro é preciso cancelar (para não ser cobrado depois).
 */
export async function deleteAccountAction(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = deleteAccountSchema.safeParse({ currentPassword: formData.get("currentPassword"), confirm: formData.get("confirm") });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };
  if (!(await allowAll([["password_user", user.id]]))) return { error: TOO_MANY };

  if (await hasAdminRole()) return { error: "Conta de administrador não pode ser excluída por aqui. Passe o papel de admin para outra pessoa antes." };
  const ent = await getEntitlements();
  if (ent?.subscription && ent.subscription.status !== "canceled" && !ent.subscription.cancel_at_period_end) {
    return { error: "Cancele a assinatura em Assinatura → Gerenciar antes de excluir a conta, para não haver nova cobrança." };
  }

  const supabase = await createClient();
  const { data: ok, error: checkError } = await supabase.rpc("verify_current_password", { p_password: parsed.data.currentPassword });
  if (checkError?.message.includes("rate_limited")) return { error: TOO_MANY };
  if (checkError || ok !== true) return { fieldErrors: { currentPassword: ["Senha incorreta."] } };

  try {
    // Remove os vídeos guardados no Storage antes (o banco apaga o resto em cascata).
    const admin = createAdminClient();
    const { data: files } = await admin.storage.from("ai-videos").list(user.id, { limit: 1000 });
    if (files?.length) await admin.storage.from("ai-videos").remove(files.map((f) => `${user.id}/${f.name}`));
    await recordSecurityEvent("account.deleted", user.id);
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) throw error;
  } catch (err) {
    console.error("[delete-account]", err instanceof Error ? err.message : err);
    return { error: "Não foi possível excluir a conta agora. Tente de novo ou fale com o suporte." };
  }
  await supabase.auth.signOut();
  redirect("/");
}
