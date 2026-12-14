"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/dal";
import { aiAccessError } from "@/lib/billing/access";
import { generateStructured, isAiConfigured } from "@/lib/ai/claude";
import {
  sanitizeInsight,
  scriptsToStudioOutput,
  viralInsightOutputSchema,
  viralInsightPrompt,
  viralScriptsOutputSchema,
  viralScriptsPrompt,
  type ProductContext,
  type StudioOutput,
  type ViralVideoContext,
} from "@/lib/ai/prompts";
import { takeAiQuota } from "@/lib/ai/quota";
import { getProductContext } from "@/lib/data/ai";
import { getStoredViralInsight, getViralVideo, type ViralInsight, type ViralVideoDetail } from "@/lib/data/viral";
import { getVideoBalance } from "@/lib/data/video";
import { env } from "@/lib/env.server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { toFieldErrors, type FormState } from "@/lib/validation/auth";
import { viralScriptsSchema } from "@/lib/validation/viral";

export type ScriptsState = FormState & { result?: StudioOutput; balance?: number };
export type InsightState = FormState & { insight?: ViralInsight };

function videoContext(v: ViralVideoDetail): ViralVideoContext {
  return { title: v.title, authorHandle: v.author_handle, notes: v.notes, transcript: v.transcript, category: v.category?.name ?? null };
}

/** Multiplicador de roteiros: 1 crédito por roteiro, cobrado só depois que a IA entrega. */
export async function generateViralScriptsAction(_: ScriptsState, formData: FormData): Promise<ScriptsState> {
  const user = await requireUser();
  if (!isAiConfigured()) return { error: "A IA ainda não foi configurada neste servidor." };
  const noAccess = await aiAccessError();
  if (noAccess) return { error: noAccess };

  const parsed = viralScriptsSchema.safeParse({
    videoId: formData.get("videoId"),
    count: formData.get("count"),
    productMode: formData.get("productMode"),
    productId: formData.get("productId") ?? "",
    customName: formData.get("customName") ?? "",
    customDescription: formData.get("customDescription") ?? "",
  });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };
  const input = parsed.data;

  // RLS: só devolve vídeo publicado (ou qualquer um para o admin).
  const video = await getViralVideo(input.videoId);
  if (!video) return { error: "Esse vídeo não está mais na vitrine." };

  let product: ProductContext | null = null;
  let productId: string | null = null;
  if (input.productMode === "proprio") {
    product = { name: input.customName, description: input.customDescription || null, price_cents: 0, source_platform: "", product_type: "physical" };
  } else {
    productId = input.productMode === "catalogo" ? input.productId : (video.product?.id ?? null);
    product = productId ? await getProductContext(productId) : null;
    if (input.productMode === "catalogo" && !product) return { fieldErrors: { productId: ["Produto não encontrado."] } };
    // Vídeo sem produto ligado: a IA usa o título do vídeo como produto.
    product ??= { name: video.title, description: video.notes, price_cents: 0, source_platform: "", product_type: "physical", category: video.category?.name ?? null };
  }

  const balance = await getVideoBalance(user.id);
  if (balance < input.count) {
    return { error: `Você precisa de ${input.count} crédito(s) e tem ${balance}. Escolha menos roteiros ou recarregue em Assinatura.`, balance };
  }

  const quota = await takeAiQuota("vitrine");
  if (!quota.ok) return { error: quota.error };

  const { system, prompt } = viralScriptsPrompt(videoContext(video), product, input.count);
  const result = await generateStructured({ schema: viralScriptsOutputSchema, system, prompt, maxTokens: 2500 * input.count });
  if (!result.ok) return { error: `${result.error} Nenhum crédito foi usado.` };
  const output = scriptsToStudioOutput(result.data, input.count);
  const delivered = output.variacoes.length;
  if (delivered === 0) return { error: "A IA não devolveu nenhum roteiro. Tente de novo. Nenhum crédito foi usado." };

  // Cobra só os roteiros entregues, numa operação atômica e sem cobrar duas vezes.
  const supabase = await createClient();
  const { data: newBalance, error: chargeError } = await supabase.rpc("consume_credits", {
    p_amount: delivered,
    p_reason: delivered === 1 ? "1 roteiro da vitrine" : `${delivered} roteiros da vitrine`,
    p_idempotency_key: `viral_scripts:${crypto.randomUUID()}`,
  });
  if (chargeError) {
    return {
      error: chargeError.message.includes("insufficient_credits")
        ? "Seu saldo de créditos acabou antes de terminar. Recarregue em Assinatura e tente de novo."
        : "Não foi possível descontar os créditos. Tente de novo.",
    };
  }

  const { error: saveError } = await supabase.from("ai_generations").insert({
    user_id: user.id,
    product_id: productId,
    kind: "roteiro",
    input: { origem: "vitrine", about: `Vitrine: ${product.name}`.slice(0, 160), video_id: video.id, video: video.title.slice(0, 160), produto: product.name.slice(0, 160), roteiros: delivered },
    output,
  });
  revalidatePath("/studio");
  revalidatePath("/dashboard");
  return {
    ok: true,
    message: `${delivered === 1 ? "1 roteiro gerado" : `${delivered} roteiros gerados`}${saveError ? ". Não foi possível salvar no histórico." : " e salvos no histórico do Studio IA."}`,
    result: output,
    balance: typeof newBalance === "number" ? newBalance : undefined,
  };
}

/** Insight viral: gerado uma vez por vídeo e guardado para todos (gera de novo se o admin mudar o vídeo). */
export async function generateViralInsightAction(_: InsightState, formData: FormData): Promise<InsightState> {
  await requireUser();
  const id = String(formData.get("videoId") ?? "");
  const video = /^[0-9a-f-]{36}$/i.test(id) ? await getViralVideo(id) : null;
  if (!video) return { error: "Esse vídeo não está mais na vitrine." };

  const stored = await getStoredViralInsight(video.id, video.updated_at);
  if (stored) return { ok: true, insight: stored };

  if (!isAiConfigured()) return { error: "A IA ainda não foi configurada neste servidor." };
  const noAccess = await aiAccessError();
  if (noAccess) return { error: noAccess };
  const quota = await takeAiQuota("vitrine");
  if (!quota.ok) return { error: quota.error };

  const product = video.product ? await getProductContext(video.product.id) : null;
  const { system, prompt } = viralInsightPrompt(videoContext(video), product);
  const result = await generateStructured({ schema: viralInsightOutputSchema, system, prompt, maxTokens: 3000 });
  if (!result.ok) return { error: result.error };
  const insight = sanitizeInsight(result.data);

  // Guardar exige a chave secreta do servidor; sem ela, o insight só aparece agora.
  if (env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const { error } = await createAdminClient()
        .from("viral_video_insights")
        .upsert({ video_id: video.id, content: insight, video_updated_at: video.updated_at, created_at: new Date().toISOString() });
      if (error) console.error("[vitrine] não salvou o insight:", error.code);
      else revalidatePath(`/vitrine/${video.id}`);
    } catch (error) {
      console.error("[vitrine] não salvou o insight:", error instanceof Error ? error.name : error);
    }
  }
  return { ok: true, insight };
}
