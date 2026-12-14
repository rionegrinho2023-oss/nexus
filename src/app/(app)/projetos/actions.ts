"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/utils";
import { projectSchema, toFieldErrors, type FormState } from "@/lib/validation/auth";

const MAX_PROJECTS = 200;

export async function createProjectAction(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = projectSchema.safeParse({ name: formData.get("name"), description: formData.get("description") ?? "" });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  const supabase = await createClient();
  const { count } = await supabase.from("projects").select("*", { count: "exact", head: true }).eq("user_id", user.id);
  if ((count ?? 0) >= MAX_PROJECTS) return { error: `Limite de ${MAX_PROJECTS} projetos atingido.` };

  // user_id vem da sessão no servidor; o RLS também exige user_id = auth.uid().
  const { error } = await supabase.from("projects").insert({
    user_id: user.id,
    name: parsed.data.name,
    description: parsed.data.description || null,
  });
  if (error) return { error: "Não foi possível criar o projeto. Tente de novo." };

  revalidatePath("/projetos");
  revalidatePath("/dashboard");
  return { ok: true, message: "Projeto criado." };
}

export async function deleteProjectAction(id: string): Promise<{ error?: string }> {
  const user = await requireUser();
  if (!isUuid(id)) return { error: "Projeto inválido." };

  const supabase = await createClient();
  const { data, error } = await supabase.from("projects").delete().eq("id", id).eq("user_id", user.id).select("id");
  if (error) return { error: "Não foi possível excluir. Tente de novo." };
  if (!data?.length) return { error: "Projeto não encontrado." };

  revalidatePath("/projetos");
  revalidatePath("/dashboard");
  return {};
}
