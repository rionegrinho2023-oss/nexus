import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { isMissingColumn } from "@/lib/utils";
import { productNameFromCaption, productSlug } from "./tiktok";

type Supabase = Awaited<ReturnType<typeof createClient>>;

type VideoRow = {
  id: string;
  tiktok_video_id: string;
  title: string;
  author_handle: string;
  thumbnail_url?: string | null;
};

export type ProductSyncResult = {
  /** Produtos novos criados como rascunho para revisar. */
  created: number;
  /** Vídeos ligados a um produto que já existia (mesmo vídeo de origem). */
  linked: number;
  failed: number;
  /** A migração dos produtos automáticos ainda não foi aplicada no banco. */
  unavailable: boolean;
};

/** Teto por chamada: o botão "mandar para o marketplace" roda de novo para o resto. */
export const MAX_PRODUCT_SYNC = 100;

const DUPLICATE = "23505";

async function loadVideos(supabase: Supabase, tiktokIds: string[] | null) {
  const run = (fields: string) => {
    let q = supabase.from("viral_videos").select(fields).is("product_id", null);
    q = tiktokIds ? q.in("tiktok_video_id", tiktokIds) : q.order("created_at", { ascending: false });
    return q.limit(MAX_PRODUCT_SYNC);
  };
  const base = "id, tiktok_video_id, title, author_handle";
  const first = await run(`${base}, thumbnail_url`);
  const { data, error } = isMissingColumn(first.error) ? await run(base) : first;
  return { videos: (data ?? []) as unknown as VideoRow[], error };
}

async function existingProductId(supabase: Supabase, tiktokId: string) {
  const { data } = await supabase.from("products").select("id").eq("source_tiktok_video_id", tiktokId).maybeSingle();
  return (data?.id as string | undefined) ?? null;
}

async function createProduct(supabase: Supabase, v: VideoRow): Promise<{ id: string | null; created: boolean }> {
  const name = productNameFromCaption(v.title, v.author_handle);
  const row = {
    name,
    image_url: v.thumbnail_url && /^https:\/\//.test(v.thumbnail_url) && v.thumbnail_url.length <= 2048 ? v.thumbnail_url : null,
    source_platform: "TikTok Shop",
    source_tiktok_video_id: v.tiktok_video_id,
    // Nunca inventar: preço e comissão ficam vazios até o admin preencher.
    price_cents: null,
    commission_cents: null,
    needs_review: true,
    is_published: false,
  };
  for (const extra of ["", Math.random().toString(36).slice(2, 6)]) {
    const { data, error } = await supabase
      .from("products")
      .insert({ ...row, slug: productSlug(name, v.tiktok_video_id, extra) })
      .select("id")
      .single();
    if (!error) return { id: data.id as string, created: true };
    if (error.code !== DUPLICATE) return { id: null, created: false };
    // Duplicado: ou outro pedido já criou o produto deste vídeo, ou o endereço já existe.
    const other = await existingProductId(supabase, v.tiktok_video_id);
    if (other) return { id: other, created: false };
  }
  return { id: null, created: false };
}

/**
 * Para cada vídeo da vitrine sem produto: liga ao produto que já veio desse vídeo, ou cria um
 * produto rascunho marcado para revisar (nome da legenda, capa do vídeo, preço e comissão vazios).
 * tiktokIds null = os vídeos mais recentes sem produto.
 */
export async function ensureProductsForVideos(supabase: Supabase, tiktokIds: string[] | null): Promise<ProductSyncResult> {
  const result: ProductSyncResult = { created: 0, linked: 0, failed: 0, unavailable: false };
  if (tiktokIds && !tiktokIds.length) return result;

  const { videos, error } = await loadVideos(supabase, tiktokIds);
  if (error) return { ...result, failed: tiktokIds?.length ?? 0 };
  if (!videos.length) return result;

  const probe = await supabase
    .from("products")
    .select("id, source_tiktok_video_id")
    .in("source_tiktok_video_id", videos.map((v) => v.tiktok_video_id));
  if (isMissingColumn(probe.error)) return { ...result, unavailable: true };
  if (probe.error) return { ...result, failed: videos.length };
  const known = new Map((probe.data ?? []).map((p) => [p.source_tiktok_video_id as string, p.id as string]));

  for (const v of videos) {
    let productId = known.get(v.tiktok_video_id) ?? null;
    let created = false;
    if (!productId) ({ id: productId, created } = await createProduct(supabase, v));
    if (!productId) {
      result.failed++;
      continue;
    }
    const { data, error: linkError } = await supabase
      .from("viral_videos")
      .update({ product_id: productId })
      .eq("id", v.id)
      .is("product_id", null)
      .select("id");
    if (linkError) result.failed++;
    else if (created) result.created++;
    else if (data?.length) result.linked++;
  }
  return result;
}

export function productSyncMessage(r: ProductSyncResult) {
  if (r.unavailable) return "Os produtos automáticos começam a funcionar assim que a atualização do banco for aplicada.";
  const parts = [
    r.created ? `${r.created} ${r.created === 1 ? "produto novo" : "produtos novos"} no marketplace como rascunho para revisar` : "",
    r.linked ? `${r.linked} ${r.linked === 1 ? "vídeo ligado" : "vídeos ligados"} a produto que já existia` : "",
    r.failed ? `${r.failed} não ${r.failed === 1 ? "deu" : "deram"} certo` : "",
  ].filter(Boolean);
  return parts.join(", ");
}
