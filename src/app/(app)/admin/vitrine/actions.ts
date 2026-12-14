"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { isMissingColumn, isUuid } from "@/lib/utils";
import { toFieldErrors, type FormState } from "@/lib/validation/auth";
import { viralVideoSchema } from "@/lib/validation/catalog";
import { viralMetricsSchema } from "@/lib/validation/viral";
import { allowAttempt, TOO_MANY } from "@/lib/security/rate-limit";
import { MAX_BULK_LINKS, pairLinks, parseTikTokUrl, splitLinks } from "@/lib/viral/tiktok";
import { fetchTikTokOembed, resolveTikTokLink } from "@/lib/viral/tiktok-fetch";
import { ensureProductsForVideos, productSyncMessage } from "@/lib/viral/products-from-videos";

/** Vitrine viral (admin). O banco confere is_admin() de novo e registra tudo em admin_logs. */

function revalidateMarketplace() {
  revalidatePath("/marketplace");
  revalidatePath("/admin/produtos");
}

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

  // Link completo direto; link curto (vm/vt.tiktok.com) o servidor segue só dentro do TikTok.
  const full = parseTikTokUrl(d.tiktokUrl);
  const resolved = full ? { videoId: full.videoId, handle: full.handle } : await resolveTikTokLink(d.tiktokUrl);
  const handle = resolved?.handle ?? (resolved ? (await fetchTikTokOembed(resolved.videoId, null))?.handle : null);
  if (!resolved || !handle) {
    return { fieldErrors: { tiktokUrl: ["Não reconheci esse link. Use o link do vídeo no TikTok: https://www.tiktok.com/@perfil/video/123..."] } };
  }
  const tiktok = { videoId: resolved.videoId, handle };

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

export type BulkImportState = FormState & {
  summary?: { created: string[]; duplicates: string[]; invalid: string[]; failed: string[] };
};

/** Processa uma lista em lotes pequenos (não abre 50 conexões com o TikTok de uma vez). */
async function inBatches<T, R>(items: T[], size: number, fn: (item: T) => Promise<R>) {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += size) out.push(...(await Promise.all(items.slice(i, i + size).map(fn))));
  return out;
}

/**
 * Vários links do TikTok de uma vez, em pares: link do vídeo e, na linha de baixo, o link do
 * produto no TikTok Shop. Título, @ e capa vêm do oEmbed oficial. Com link do produto, o vídeo e o
 * produto são publicados na hora (preço "Ver no TikTok Shop", sem comissão: o TikTok não informa).
 * Sem link do produto, os dois entram como rascunho. Nada de métricas nem de raspar páginas.
 */
export async function importViralVideosAction(_: BulkImportState, formData: FormData): Promise<BulkImportState> {
  const admin = await requireAdmin();
  const raw = String(formData.get("links") ?? "");
  if (raw.length > 40_000) return { fieldErrors: { links: ["Texto muito longo. Cole até 50 vídeos."] } };
  const links = splitLinks(raw, false);
  if (!links.length) return { fieldErrors: { links: ["Cole pelo menos um link do TikTok."] } };
  if (links.length > MAX_BULK_LINKS * 2) return { fieldErrors: { links: [`Cole até ${MAX_BULK_LINKS} vídeos por vez, cada um com o link do produto embaixo.`] } };
  if (!(await allowAttempt("viral_import_user", admin.id))) return { error: TOO_MANY };

  const failed: string[] = [];
  const duplicates: string[] = [];
  const created: string[] = [];

  // 1) Link -> número do vídeo (links curtos são seguidos só dentro do TikTok). Link que não é vídeo pode ser o produto.
  const unique = [...new Set(links)];
  const resolved = new Map(await inBatches(unique, 5, async (link) => [link, await resolveTikTokLink(link)] as const));
  const { pairs, invalid } = pairLinks(links, (l) => Boolean(resolved.get(l)));
  if (pairs.length > MAX_BULK_LINKS) return { fieldErrors: { links: [`Cole até ${MAX_BULK_LINKS} vídeos por vez (você colou ${pairs.length}).`] } };

  const byId = new Map<string, { link: string; handle: string | null; product: string | null }>();
  for (const pair of pairs) {
    const video = resolved.get(pair.video)!;
    const seen = byId.get(video.videoId);
    if (!seen) byId.set(video.videoId, { link: pair.video, handle: video.handle, product: pair.product });
    else {
      if (!seen.product && pair.product) seen.product = pair.product;
      duplicates.push(pair.video);
    }
  }
  const ids = [...byId.keys()];
  const productLinks = new Map([...byId].filter(([, v]) => v.product).map(([id, v]) => [id, v.product as string]));

  // 2) O que já está na vitrine não é criado de novo (mas recebe o link do produto, se veio).
  const supabase = await createClient();
  const toCreate = new Map(byId);
  if (ids.length) {
    const { data, error } = await supabase.from("viral_videos").select("tiktok_video_id").in("tiktok_video_id", ids);
    if (error) return { error: "Não foi possível conferir a vitrine. Tente de novo." };
    for (const row of data ?? []) {
      const id = row.tiktok_video_id as string;
      const hit = toCreate.get(id);
      if (hit) duplicates.push(hit.link);
      toCreate.delete(id);
      const product = productLinks.get(id);
      if (product) await supabase.from("viral_videos").update({ shop_url: product, is_published: true }).eq("tiktok_video_id", id);
    }
  }

  // 3) Título, @ e capa pelo oEmbed oficial. Com link do produto já entra publicado.
  let withThumb = true;
  await inBatches([...toCreate.entries()], 5, async ([videoId, { link, handle, product }]) => {
    const meta = await fetchTikTokOembed(videoId, handle);
    const author = handle ?? meta?.handle ?? null;
    if (!meta || !author) {
      failed.push(link);
      productLinks.delete(videoId);
      return;
    }
    const row = {
      tiktok_video_id: videoId,
      author_handle: author,
      title: meta.title || `Vídeo de @${author}`,
      is_published: Boolean(product),
      ...(product ? { shop_url: product } : {}),
      ...(withThumb && meta.thumbnailUrl ? { thumbnail_url: meta.thumbnailUrl } : {}),
    };
    let { error } = await supabase.from("viral_videos").insert(row);
    if (error && isMissingColumn(error)) {
      withThumb = false; // migração da capa ainda não aplicada
      const { thumbnail_url: _drop, ...rest } = row as typeof row & { thumbnail_url?: string };
      void _drop;
      ({ error } = await supabase.from("viral_videos").insert(rest));
    }
    if (!error) created.push(link);
    else if (error.code === "23505") duplicates.push(link);
    else {
      failed.push(link);
      productLinks.delete(videoId);
    }
  });

  // 4) Cada vídeo vira produto no marketplace. Com link do TikTok Shop, o produto já é publicado.
  const products = await ensureProductsForVideos(supabase, ids);
  let published = 0;
  if (!products.unavailable) {
    for (const [videoId, url] of productLinks) {
      const { data, error } = await supabase
        .from("products")
        .update({ affiliate_program_url: url, source_platform: "TikTok Shop", is_published: true, needs_review: false })
        .eq("source_tiktok_video_id", videoId)
        .select("id");
      if (!error && data?.length) published++;
    }
  }
  if (created.length || products.created || products.linked || published) {
    revalidateShowcase();
    revalidateMarketplace();
  }

  const withoutProduct = created.length - [...productLinks.keys()].filter((id) => toCreate.has(id)).length;
  const parts = [
    published ? `${published} ${published === 1 ? "produto publicado" : "produtos publicados"} no marketplace` : "",
    created.length ? `${created.length} ${created.length === 1 ? "vídeo novo" : "vídeos novos"} na vitrine` : "",
    withoutProduct > 0 ? `${withoutProduct} sem link do produto (ficaram em rascunho)` : "",
    duplicates.length ? `${duplicates.length} já estavam na vitrine` : "",
    invalid.length ? `${invalid.length} ${invalid.length === 1 ? "link inválido" : "links inválidos"}` : "",
    failed.length ? `${failed.length} sem resposta do TikTok` : "",
  ].filter(Boolean);
  const productsLine = products.unavailable ? productSyncMessage(products) : "";
  return {
    ok: created.length > 0 || published > 0 || products.created + products.linked > 0,
    message: `${parts.join(", ") || "Nada novo para importar"}.${productsLine ? ` ${productsLine}` : ""}`,
    summary: { created, duplicates, invalid, failed },
  };
}

/** Vídeos que já estão na vitrine sem produto vão para o marketplace como rascunho para revisar. */
export async function createMissingProductsAction(): Promise<FormState> {
  const admin = await requireAdmin();
  if (!(await allowAttempt("viral_import_user", admin.id))) return { error: TOO_MANY };
  const supabase = await createClient();
  const r = await ensureProductsForVideos(supabase, null);
  if (r.created || r.linked) {
    revalidateShowcase();
    revalidateMarketplace();
  }
  if (r.unavailable) return { error: productSyncMessage(r) };
  if (!r.created && !r.linked && !r.failed) return { ok: true, message: "Todos os vídeos já têm produto." };
  if (!r.created && !r.linked) return { error: "Não foi possível criar os produtos. Tente de novo." };
  return { ok: true, message: `${productSyncMessage(r)}.` };
}

const MAX_BATCH_PUBLISH = 100;

/**
 * Publica de uma vez os vídeos marcados e os produtos ligados a eles. Produto sem preço ou sem
 * comissão continua rascunho (o banco também impede): nada é publicado com número inventado.
 */
export async function publishViralBatchAction(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const ids = [...new Set(formData.getAll("ids").map(String))].filter(isUuid);
  if (!ids.length) return { error: "Marque pelo menos um vídeo." };
  if (ids.length > MAX_BATCH_PUBLISH) return { error: `Marque até ${MAX_BATCH_PUBLISH} vídeos por vez.` };

  const supabase = await createClient();
  const { data: videos, error } = await supabase.from("viral_videos").update({ is_published: true }).in("id", ids).select("id, product_id");
  if (error) return { error: "Não foi possível publicar os vídeos." };

  const productIds = [...new Set((videos ?? []).map((v) => v.product_id as string | null).filter((v): v is string => Boolean(v)))];
  let published: string[] = [];
  if (productIds.length) {
    const run = (row: Record<string, boolean>) =>
      supabase.from("products").update(row).in("id", productIds).not("price_cents", "is", null).not("commission_cents", "is", null).select("id");
    let res = await run({ is_published: true, needs_review: false });
    if (isMissingColumn(res.error)) res = await run({ is_published: true });
    if (!res.error) published = (res.data ?? []).map((p) => p.id as string);
  }
  const pending = productIds.length - published.length;

  revalidateShowcase();
  if (published.length) revalidateMarketplace();
  const n = videos?.length ?? 0;
  const parts = [
    `${n} ${n === 1 ? "vídeo publicado" : "vídeos publicados"}`,
    published.length ? `${published.length} ${published.length === 1 ? "produto publicado" : "produtos publicados"}` : "",
    pending ? `${pending} ${pending === 1 ? "produto ficou" : "produtos ficaram"} em rascunho porque falta preço ou comissão` : "",
  ].filter(Boolean);
  return { ok: true, message: `${parts.join(", ")}.` };
}
