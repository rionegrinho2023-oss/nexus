"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/dal";
import { aiAccessError } from "@/lib/billing/access";
import { createClient } from "@/lib/supabase/server";
import { isVideoConfigured } from "@/lib/video/provider";
import { startErrorMessage } from "@/lib/video/rules";
import { refreshJob, submitJob } from "@/lib/video/service";
import { videoSchema } from "@/lib/validation/video";
import { toFieldErrors, type FormState } from "@/lib/validation/auth";

export type VideoState = FormState & { ok?: boolean };

export async function startVideoAction(_: VideoState, formData: FormData): Promise<VideoState> {
  await requireUser();
  if (!isVideoConfigured()) return { error: "O vídeo de IA ainda não foi configurado neste servidor." };
  const noAccess = await aiAccessError();
  if (noAccess) return { error: "O vídeo de IA faz parte dos planos PRO e PLUS." };

  const parsed = videoSchema.safeParse({
    productId: formData.get("productId") ?? "",
    imageUrl: formData.get("imageUrl") ?? "",
    prompt: formData.get("prompt") ?? "",
    duration: formData.get("duration") ?? 5,
  });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };
  const input = parsed.data;

  const supabase = await createClient();
  let imageUrl = input.imageUrl;
  if (input.productId) {
    const { data: product } = await supabase.from("products").select("image_url").eq("id", input.productId).eq("is_published", true).maybeSingle();
    if (!product) return { fieldErrors: { productId: ["Produto não encontrado."] } };
    if (!imageUrl && typeof product.image_url === "string" && product.image_url.startsWith("https://")) imageUrl = product.image_url;
  }
  if (!imageUrl) return { fieldErrors: { imageUrl: ["Escolha um produto com foto ou cole o link de uma imagem."] } };

  // Cria o pedido e desconta 1 vídeo do saldo numa só transação no banco.
  const { data: id, error } = await supabase.rpc("start_video_generation", {
    p_product_id: input.productId || null,
    p_image_url: imageUrl,
    p_prompt: input.prompt,
    p_duration: input.duration,
  });
  if (error || typeof id !== "string") return { error: startErrorMessage(error?.message) };

  await submitJob(id);
  revalidatePath("/video-ia");
  revalidatePath("/dashboard");
  return { ok: true };
}

/** Confere os vídeos em andamento do usuário logado. Devolve quantos ainda estão em andamento. */
export async function refreshVideosAction(): Promise<{ pending: number }> {
  const user = await requireUser();
  const supabase = await createClient();
  // RLS: só os pedidos do próprio usuário.
  const { data } = await supabase
    .from("video_generations")
    .select("id")
    .eq("user_id", user.id)
    .in("status", ["queued", "processing"])
    .order("created_at", { ascending: true })
    .limit(3);
  const ids = (data ?? []).map((r) => r.id as string);
  if (ids.length === 0) return { pending: 0 };
  if (isVideoConfigured()) await Promise.all(ids.map((id) => refreshJob(id)));

  const { count } = await supabase
    .from("video_generations")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .in("status", ["queued", "processing"]);
  if ((count ?? 0) < ids.length) {
    revalidatePath("/video-ia");
    revalidatePath("/dashboard");
  }
  return { pending: count ?? 0 };
}
