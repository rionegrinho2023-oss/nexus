"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/utils";
import { toFieldErrors, type FormState } from "@/lib/validation/auth";
import { viralVideoSchema } from "@/lib/validation/catalog";
import { viralMetricsSchema } from "@/lib/validation/viral";
import { isShortTikTokUrl, parseTikTokUrl } from "@/lib/viral/tiktok";

/** Vitrine viral (admin). O banco confere is_admin() de novo e registra tudo em admin_logs. */

function revalidateShowcase() {
  revalidatePath("/vitrine");
  revalidatePath("/admin/vitrine");
  revalidatePath("/produtos/[slug]", "page");
}

export async function addViralVideoAction(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = viralVideoSchema.safeParse({
    tiktokUrl: formData.get("tiktokUrl") ?? "",
    title: formData.get("title") ?? "",
    notes: formData.get("notes") ?? "",
    productId: formData.get("productId") ?? "",
    categoryId: formData.get("categoryId") ?? "",
    shopUrl: formData.get("shopUrl") ?? "",
    isPublished: formData.get("isPublished"),
  });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };
  const d = parsed.data;

  const tiktok = parseTikTokUrl(d.tiktokUrl);
  if (!tiktok) {
    return {
      fieldErrors: {
        tiktokUrl: [
          isShortTikTokUrl(d.tiktokUrl)
            ? "Link curto não é aceito. Abra no navegador e copie o link completo (tiktok.com/@perfil/video/...)."
            : "Use o link completo do vídeo: https://www.tiktok.com/@perfil/video/123...",
        ],
      },
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("viral_videos").insert({
    tiktok_video_id: tiktok.videoId,
    author_handle: tiktok.handle,
    title: d.title,
    notes: d.notes || null,
    product_id: d.productId,
    category_id: d.categoryId,
    shop_url: d.shopUrl,
    is_published: d.isPublished,
  });
  if (error) {
    if (error.code === "23505") return { fieldErrors: { tiktokUrl: ["Esse vídeo já está na vitrine."] } };
    return { error: "Não foi possível adicionar o vídeo." };
  }
  revalidateShowcase();
  return { ok: true, message: "Vídeo adicionado à vitrine." };
}

export async function setViralPublishedAction(id: string, published: boolean): Promise<{ error?: string }> {
  await requireAdmin();
  if (!isUuid(id)) return { error: "Vídeo inválido." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("viral_videos").update({ is_published: published }).eq("id", id).select("id");
  if (error || !data?.length) return { error: "Não foi possível alterar." };
  revalidateShowcase();
  return {};
}

export async function deleteViralVideoAction(id: string): Promise<{ error?: string }> {
  await requireAdmin();
  if (!isUuid(id)) return { error: "Vídeo inválido." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("viral_videos").delete().eq("id", id).select("id");
  if (error || !data?.length) return { error: "Não foi possível excluir." };
  revalidateShowcase();
  return {};
}

/** Métricas reais (copiadas de uma fonte, com a data) e transcrição. Nunca número inventado. */
export async function updateViralMetricsAction(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = viralMetricsSchema.safeParse({
    id: formData.get("id") ?? "",
    revenue: formData.get("revenue") ?? "",
    sales: formData.get("sales") ?? "",
    views: formData.get("views") ?? "",
    likes: formData.get("likes") ?? "",
    source: formData.get("source") ?? "",
    collectedOn: formData.get("collectedOn") ?? "",
    transcript: formData.get("transcript") ?? "",
  });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };
  const d = parsed.data;
  const hasNumbers = d.revenue !== null || d.sales !== null || d.views !== null || d.likes !== null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("viral_videos")
    .update({
      revenue_cents: d.revenue,
      sales_count: d.sales,
      views_count: d.views,
      likes_count: d.likes,
      // Sem número, a fonte e a data não servem para nada: limpa tudo junto.
      metrics_source: hasNumbers ? d.source : null,
      metrics_collected_on: hasNumbers ? d.collectedOn : null,
      transcript: d.transcript || null,
    })
    .eq("id", d.id)
    .select("id");
  if (error || !data?.length) return { error: "Não foi possível salvar." };
  revalidateShowcase();
  revalidatePath(`/vitrine/${d.id}`);
  return { ok: true, message: hasNumbers ? "Métricas e transcrição salvas." : "Salvo. Sem números, o vídeo não mostra cards de métricas." };
}
