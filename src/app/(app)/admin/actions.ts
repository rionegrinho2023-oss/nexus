"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

const setRoleSchema = z.object({ userId: z.uuid(), role: z.enum(["user", "admin"]) });

export async function setUserRoleAction(userId: string, role: string): Promise<{ error?: string }> {
  const admin = await requireAdmin();
  const parsed = setRoleSchema.safeParse({ userId, role });
  if (!parsed.success) return { error: "Dados inválidos." };
  if (parsed.data.userId === admin.id) return { error: "Você não pode alterar o seu próprio papel." };

  const supabase = await createClient();
  // O banco checa de novo se quem chama é admin e grava o registro em admin_logs.
  const { error } = await supabase.rpc("admin_set_role", { p_user: parsed.data.userId, p_role: parsed.data.role });
  if (error) {
    if (error.message.includes("cannot_change_own_role")) return { error: "Você não pode alterar o seu próprio papel." };
    if (error.message.includes("user_not_found")) return { error: "Usuário não encontrado." };
    return { error: "Não foi possível alterar o papel." };
  }
  revalidatePath("/admin", "layout");
  return {};
}

const creditSchema = z.object({
  userId: z.uuid(),
  amount: z.coerce.number().int("Use um número inteiro.").refine((n) => n !== 0 && Math.abs(n) <= 10000, "Entre -10000 e 10000, diferente de 0."),
  reason: z.string().trim().min(3, "Escreva o motivo (mín. 3 letras).").max(200),
});

export type CreditState = { error?: string; ok?: string };

/** Admin adiciona (número positivo) ou remove (negativo) vídeos de um usuário. */
export async function adjustCreditsAction(_: CreditState, formData: FormData): Promise<CreditState> {
  await requireAdmin();
  const parsed = creditSchema.safeParse({ userId: formData.get("userId"), amount: formData.get("amount"), reason: formData.get("reason") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Dados inválidos." };

  const supabase = await createClient();
  // O banco checa de novo se quem chama é admin, trava o saldo e grava em admin_logs.
  const { data, error } = await supabase.rpc("admin_adjust_credits", {
    p_user: parsed.data.userId,
    p_amount: parsed.data.amount,
    p_reason: parsed.data.reason,
  });
  if (error) {
    if (error.message.includes("insufficient_credits")) return { error: "O saldo não pode ficar negativo." };
    if (error.message.includes("wallet_not_found")) return { error: "Usuário não encontrado." };
    return { error: "Não foi possível ajustar os créditos." };
  }
  revalidatePath("/admin/usuarios");
  return { ok: `Saldo agora: ${data}` };
}
