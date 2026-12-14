"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/dal";
import { aiAccessError } from "@/lib/billing/access";
import { generateStructured, isAiConfigured } from "@/lib/ai/claude";
import { autopilotOutputSchema, autopilotPrompt, sanitizePlan } from "@/lib/ai/prompts";
import { takeAiQuota } from "@/lib/ai/quota";
import { getProductContext } from "@/lib/data/ai";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/utils";
import { autopilotSchema, campaignStatusSchema } from "@/lib/validation/ai";
import { toFieldErrors, type FormState } from "@/lib/validation/auth";

export async function createCampaignAction(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!isAiConfigured()) return { error: "A IA ainda não foi configurada neste servidor." };
  const noAccess = await aiAccessError();
  if (noAccess) return { error: noAccess };

  const parsed = autopilotSchema.safeParse({
    productId: formData.get("productId"),
    goal: formData.get("goal"),
    channels: formData.getAll("channels"),
    days: formData.get("days"),
    audience: formData.get("audience") ?? "",
    notes: formData.get("notes") ?? "",
  });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };
  const input = parsed.data;

  const product = await getProductContext(input.productId);
  if (!product) return { fieldErrors: { productId: ["Produto não encontrado."] } };

  const existing = await createClient();
  const { count } = await existing.from("campaigns").select("id", { count: "exact", head: true }).eq("user_id", user.id);
  if ((count ?? 0) >= 500) return { error: "Limite de 500 campanhas atingido. Apague alguma antiga para criar outra." };

  const quota = await takeAiQuota("autopilot");
  if (!quota.ok) return { error: quota.error };

  const { system, prompt, max } = autopilotPrompt(input, product);
  const result = await generateStructured({ schema: autopilotOutputSchema, system, prompt, maxTokens: 16000 });
  if (!result.ok) return { error: result.error };
  const plan = sanitizePlan(result.data, input, max);
  if (plan.posts.length === 0) return { error: "A IA não montou nenhum post. Tente de novo." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("campaigns")
    .insert({
      user_id: user.id,
      product_id: input.productId,
      name: plan.nome,
      status: "draft",
      platform: input.channels.join(", "),
      audience: input.audience || null,
      style: input.goal,
      content: { ...plan, dias: input.days, objetivo: input.goal },
    })
    .select("id")
    .single();
  if (error || !data) return { error: "O plano foi gerado, mas não foi possível salvar. Tente de novo." };

  revalidatePath("/autopilot");
  revalidatePath("/dashboard");
  redirect(`/autopilot/${data.id}?criada=1`);
}

export async function setCampaignStatusAction(id: string, status: string): Promise<{ error?: string }> {
  const user = await requireUser();
  const parsed = campaignStatusSchema.safeParse(status);
  if (!isUuid(id) || !parsed.success) return { error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.from("campaigns").update({ status: parsed.data }).eq("id", id).eq("user_id", user.id);
  if (error) return { error: "Não foi possível mudar o status." };
  revalidatePath("/autopilot", "layout");
  revalidatePath("/dashboard");
  return {};
}

export async function deleteCampaignAction(id: string): Promise<{ error?: string }> {
  const user = await requireUser();
  if (!isUuid(id)) return { error: "Campanha inválida." };
  const supabase = await createClient();
  const { error } = await supabase.from("campaigns").delete().eq("id", id).eq("user_id", user.id);
  if (error) return { error: "Não foi possível apagar a campanha." };
  revalidatePath("/autopilot", "layout");
  revalidatePath("/dashboard");
  redirect("/autopilot");
}
