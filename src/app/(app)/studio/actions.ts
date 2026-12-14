"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/dal";
import { aiAccessError } from "@/lib/billing/access";
import { generateStructured, isAiConfigured } from "@/lib/ai/claude";
import { studioOutputSchema, studioPrompt, type StudioOutput } from "@/lib/ai/prompts";
import { takeAiQuota } from "@/lib/ai/quota";
import { getProductContext } from "@/lib/data/ai";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/utils";
import { studioSchema } from "@/lib/validation/ai";
import { toFieldErrors, type FormState } from "@/lib/validation/auth";

export type StudioState = FormState & { result?: StudioOutput };

export async function generateStudioAction(_: StudioState, formData: FormData): Promise<StudioState> {
  const user = await requireUser();
  if (!isAiConfigured()) return { error: "A IA ainda não foi configurada neste servidor." };
  const noAccess = await aiAccessError();
  if (noAccess) return { error: noAccess };

  const parsed = studioSchema.safeParse({
    kind: formData.get("kind"),
    productId: formData.get("productId") ?? "",
    about: formData.get("about") ?? "",
    audience: formData.get("audience") ?? "",
    tone: formData.get("tone"),
    variations: formData.get("variations") ?? 3,
  });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };
  const input = parsed.data;

  const product = input.productId ? await getProductContext(input.productId) : null;
  if (input.productId && !product) return { fieldErrors: { productId: ["Produto não encontrado."] } };

  const quota = await takeAiQuota("studio");
  if (!quota.ok) return { error: quota.error };

  const { system, prompt } = studioPrompt(input, product);
  const result = await generateStructured({ schema: studioOutputSchema, system, prompt, maxTokens: 6000 });
  if (!result.ok) return { error: result.error };

  const output: StudioOutput = {
    variacoes: result.data.variacoes.slice(0, input.variations).map((v) => ({ titulo: v.titulo.slice(0, 200), texto: v.texto.slice(0, 4000) })),
    hashtags: result.data.hashtags.slice(0, 8).map((h) => h.replace(/\s+/g, "").slice(0, 40)),
    dica: result.data.dica.slice(0, 400),
  };

  const supabase = await createClient();
  const { error } = await supabase.from("ai_generations").insert({
    user_id: user.id,
    product_id: input.productId,
    kind: input.kind,
    input: { tone: input.tone, about: input.about, audience: input.audience, variations: input.variations },
    output,
  });
  revalidatePath("/studio");
  return {
    ok: true,
    message: error ? "Texto gerado, mas não foi possível salvar no histórico." : "Texto gerado e salvo no histórico.",
    result: output,
  };
}

export async function deleteGenerationAction(id: string): Promise<{ error?: string }> {
  const user = await requireUser();
  if (!isUuid(id)) return { error: "Item inválido." };
  const supabase = await createClient();
  const { error } = await supabase.from("ai_generations").delete().eq("id", id).eq("user_id", user.id);
  if (error) return { error: "Não foi possível apagar." };
  revalidatePath("/studio");
  return {};
}
