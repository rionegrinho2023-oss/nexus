"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { isMissingColumn, isUuid } from "@/lib/utils";
import { toFieldErrors, type FormState } from "@/lib/validation/auth";
import { viralVideoSchema } from "@/lib/validation/catalog";
import { viralMetricsSchema } from "@/lib/validation/viral";
import { allowAttempt, TOO_MANY } from "@/lib/security/rate-limit";
import { MAX_BULK_LINKS, pairLinks, parseTikTokUrl, safeTikTokProductUrl, splitLinks } from "@/lib/viral/tiktok";
import { parseBRLToCents } from "@/lib/money";
import { MAX_IMPORT_JSON_BYTES, parseImportJson } from "@/lib/viral/import-json";
import { fetchTikTokOembed, fetchTikTokOembedResult, isBlockedReason, resolveTikTokLink, type OembedFailure } from "@/lib/viral/tiktok-fetch";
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
    madeWithAi: formData.get("madeWithAi") ?? "",
  });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };
  const d = parsed.data;
  const hasNumbers = d.revenue !== null || d.sales !== null || d.views !== null || d.likes !== null;

  const supabase = await createClient();
  const save = (extra: Record<string, unknown>) =>
    supabase
    .from("viral_videos")
    .update({
      ...extra,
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
  let { data, error } = await save({ made_with_ai: d.madeWithAi });
  // Antes da migração 20261214130000 a coluna não existe: salva o resto e avisa.
  const aiPending = isMissingColumn(error);
  if (aiPending) ({ data, error } = await save({}));
  if (error || !data?.length) return { error: "Não foi possível salvar." };
  revalidateShowcase();
  revalidatePath(`/vitrine/${d.id}`);
  const base = hasNumbers ? "Métricas e transcrição salvas." : "Salvo. Sem números, o vídeo não mostra cards de métricas.";
  return { ok: true, message: aiPending ? `${base} A marca "feito com IA" passa a valer depois da atualização do banco.` : base };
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

type ImportItem = { link: string; videoId: string; handle: string | null; product: string | null; name: string | null; priceCents: number | null };

const MAX_ROW_FIELD = 2048;

type RowInput = { video: string; product: string; name: string; price: string };
type Row = { video: string; product: string | null; name: string | null; priceCents: number | null };

/** Confere uma linha: link do vídeo, link do produto do TikTok, nome e preço (os dois últimos informados pelo admin). */
function checkRow(r: RowInput, label: string): { row?: Row; error?: string; empty?: boolean } {
  const video = r.video.trim().slice(0, MAX_ROW_FIELD);
  const productRaw = r.product.trim();
  const name = r.name.replace(/[\p{Cc}\p{Cf}]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 160) || null;
  const priceRaw = r.price.trim();
  if (!video && !productRaw && !name && !priceRaw) return { empty: true };
  if (!video) return { error: `${label}: falta o link do vídeo.` };
  const product = productRaw ? safeTikTokProductUrl(productRaw) : null;
  if (productRaw && !product) return { error: `${label}: o link do produto precisa ser do TikTok (https).` };
  const priceCents = priceRaw ? parseBRLToCents(priceRaw) : null;
  if (priceRaw && priceCents === null) return { error: `${label}: preço inválido. Ex.: 49,90` };
  return { row: { video, product, name, priceCents } };
}

/** Linhas da tela de importação. */
function readRows(formData: FormData) {
  const videos = formData.getAll("video").map(String);
  const products = formData.getAll("product").map(String);
  const names = formData.getAll("name").map(String);
  const prices = formData.getAll("price").map(String);
  const rows: Row[] = [];
  const errors: string[] = [];
  videos.forEach((video, i) => {
    const c = checkRow({ video, product: products[i] ?? "", name: names[i] ?? "", price: prices[i] ?? "" }, `Linha ${i + 1}`);
    if (c.row) rows.push(c.row);
    else if (c.error) errors.push(c.error);
  });
  return { rows, errors };
}

/** JSON colado ou enviado como arquivo. Itens com problema ficam de fora e aparecem no resumo. */
async function readJson(formData: FormData): Promise<{ rows: Row[]; skipped: string[] } | { error: string }> {
  const file = formData.get("jsonFile");
  let text = String(formData.get("json") ?? "").trim();
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_IMPORT_JSON_BYTES) return { error: `Arquivo muito grande (máx. ${MAX_IMPORT_JSON_BYTES / 1000} KB).` };
    text = (await file.text()).trim();
  }
  if (!text) return { error: "Escolha o arquivo JSON ou cole o conteúdo dele." };
  const parsed = parseImportJson(text, MAX_BULK_LINKS);
  if ("error" in parsed) return parsed;
  const rows: Row[] = [];
  const skipped = [...parsed.skipped];
  parsed.rows.forEach((r, i) => {
    const c = checkRow(r, r.video.trim().slice(0, 120) || `Item ${i + 1}`);
    if (c.row) rows.push(c.row);
    else if (c.error) skipped.push(c.error);
  });
  return { rows, skipped };
}

/**
 * Importa vídeos do TikTok. Duas formas na mesma tela:
 * - linhas com link do vídeo, link do produto, nome e preço (nome e preço digitados pelo admin);
 * - texto com o link do vídeo e, na linha de baixo, o link do produto.
 * Título, @ e capa vêm do oEmbed oficial. O nome e o preço do produto não são lidos do TikTok Shop:
 * os termos do TikTok proíbem extrair dados das páginas, então quem informa é o admin.
 * Com link do produto, vídeo e produto são publicados na hora. Comissão nunca é inventada.
 */
export async function importViralVideosAction(_: BulkImportState, formData: FormData): Promise<BulkImportState> {
  const admin = await requireAdmin();
  const rowMode = formData.has("video");
  const jsonMode = formData.has("json") || formData.has("jsonFile");
  let items: { link: string; product: string | null; name: string | null; priceCents: number | null }[] = [];
  const invalid: string[] = [];
  const resolved = new Map<string, { videoId: string; handle: string | null } | null>();

  if (jsonMode) {
    const read = await readJson(formData);
    if ("error" in read) return { error: read.error };
    invalid.push(...read.skipped);
    if (!read.rows.length) return { error: "Nenhum item do JSON tem link de vídeo válido.", summary: { created: [], duplicates: [], invalid, failed: [] } };
    if (!(await allowAttempt("viral_import_user", admin.id))) return { error: TOO_MANY };
    for (const [link, v] of await inBatches([...new Set(read.rows.map((r) => r.video))], 5, async (l) => [l, await resolveTikTokLink(l)] as const)) resolved.set(link, v);
    items = read.rows.map((r) => ({ link: r.video, product: r.product, name: r.name, priceCents: r.priceCents }));
  } else if (rowMode) {
    const { rows, errors } = readRows(formData);
    if (errors.length) return { error: errors.slice(0, 5).join(" ") };
    if (!rows.length) return { error: "Preencha pelo menos o link de um vídeo." };
    if (rows.length > MAX_BULK_LINKS) return { error: `Importe até ${MAX_BULK_LINKS} vídeos por vez.` };
    if (!(await allowAttempt("viral_import_user", admin.id))) return { error: TOO_MANY };
    for (const [link, v] of await inBatches([...new Set(rows.map((r) => r.video))], 5, async (l) => [l, await resolveTikTokLink(l)] as const)) resolved.set(link, v);
    items = rows.map((r) => ({ link: r.video, product: r.product, name: r.name, priceCents: r.priceCents }));
  } else {
    const raw = String(formData.get("links") ?? "");
    if (raw.length > 40_000) return { fieldErrors: { links: ["Texto muito longo. Cole até 50 vídeos."] } };
    const links = splitLinks(raw, false);
    if (!links.length) return { fieldErrors: { links: ["Cole pelo menos um link do TikTok."] } };
    if (links.length > MAX_BULK_LINKS * 2) return { fieldErrors: { links: [`Cole até ${MAX_BULK_LINKS} vídeos por vez, cada um com o link do produto embaixo.`] } };
    if (!(await allowAttempt("viral_import_user", admin.id))) return { error: TOO_MANY };
    for (const [link, v] of await inBatches([...new Set(links)], 5, async (l) => [l, await resolveTikTokLink(l)] as const)) resolved.set(link, v);
    const paired = pairLinks(links, (l) => Boolean(resolved.get(l)));
    if (paired.pairs.length > MAX_BULK_LINKS) return { fieldErrors: { links: [`Cole até ${MAX_BULK_LINKS} vídeos por vez (você colou ${paired.pairs.length}).`] } };
    invalid.push(...paired.invalid);
    items = paired.pairs.map((p) => ({ link: p.video, product: p.product, name: null, priceCents: null }));
  }

  const ready: ImportItem[] = [];
  for (const it of items) {
    const v = resolved.get(it.link);
    if (!v) invalid.push(it.link);
    else ready.push({ ...it, videoId: v.videoId, handle: v.handle });
  }
  return runImport(ready, invalid);
}

async function runImport(items: ImportItem[], invalid: string[]): Promise<BulkImportState> {
  const failed: string[] = [];
  const duplicates: string[] = [];
  const created: string[] = [];

  const byId = new Map<string, ImportItem>();
  for (const it of items) {
    const seen = byId.get(it.videoId);
    if (!seen) byId.set(it.videoId, { ...it });
    else {
      seen.product ??= it.product;
      seen.name ??= it.name;
      seen.priceCents ??= it.priceCents;
      duplicates.push(it.link);
    }
  }
  const ids = [...byId.keys()];
  const productLinks = new Map([...byId].filter(([, v]) => v.product).map(([id, v]) => [id, v.product as string]));

  // 1) O que já está na vitrine não é criado de novo (mas recebe o link do produto, se veio).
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

  // 2) Título, @ e capa pelo oEmbed oficial. Com link do produto já entra publicado.
  let withThumb = true;
  const reasons = new Map<OembedFailure, number>();
  await inBatches([...toCreate.entries()], 5, async ([videoId, { link, handle, product }]) => {
    const { meta, reason } = await fetchTikTokOembedResult(videoId, handle);
    const author = handle ?? meta?.handle ?? null;
    if (!meta || !author) {
      const why: OembedFailure = reason ?? "invalid";
      reasons.set(why, (reasons.get(why) ?? 0) + 1);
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

  // 3) Cada vídeo vira produto. Nome e preço digitados entram no produto; com link do TikTok Shop, publica.
  const products = await ensureProductsForVideos(supabase, ids);
  let published = 0;
  let draftsLeft = 0;
  if (!products.unavailable) {
    for (const [videoId, item] of byId) {
      const typed = { ...(item.name ? { name: item.name } : {}), ...(item.priceCents !== null ? { price_cents: item.priceCents } : {}) };
      const url = productLinks.get(videoId);
      if (!url) {
        if (Object.keys(typed).length) await supabase.from("products").update(typed).eq("source_tiktok_video_id", videoId);
        continue;
      }
      const base = { ...typed, affiliate_program_url: url, source_platform: "TikTok Shop" };
      const { data, error } = await supabase
        .from("products")
        .update({ ...base, is_published: true, needs_review: false })
        .eq("source_tiktok_video_id", videoId)
        .select("id");
      if (!error && data?.length) published++;
      else if (error?.code === "23514") {
        // Banco ainda exige preço e comissão para publicar: guarda nome, preço e link e deixa em rascunho.
        await supabase.from("products").update(base).eq("source_tiktok_video_id", videoId);
        draftsLeft++;
      }
    }
  }
  if (created.length || products.created || products.linked || published || draftsLeft) {
    revalidateShowcase();
    revalidateMarketplace();
  }

  const createdSet = new Set(created);
  const withoutProduct = [...toCreate].filter(([id, it]) => createdSet.has(it.link) && !productLinks.has(id)).length;
  const parts = [
    published ? `${published} ${published === 1 ? "produto publicado" : "produtos publicados"} no marketplace` : "",
    draftsLeft ? `${draftsLeft} ${draftsLeft === 1 ? "produto ficou" : "produtos ficaram"} em rascunho até liberar a publicação sem comissão` : "",
    created.length ? `${created.length} ${created.length === 1 ? "vídeo novo" : "vídeos novos"} na vitrine` : "",
    withoutProduct > 0 ? `${withoutProduct} sem link do produto (ficaram em rascunho)` : "",
    duplicates.length ? `${duplicates.length} já estavam na vitrine` : "",
    invalid.length ? `${invalid.length} ${invalid.length === 1 ? "link inválido" : "links inválidos"}` : "",
    failed.length ? `${failed.length} sem os dados do TikTok` : "",
  ].filter(Boolean);
  const productsLine = products.unavailable ? productSyncMessage(products) : "";
  if (reasons.size) console.warn("[tiktok] oembed sem dados:", JSON.stringify(Object.fromEntries(reasons)));
  const tiktokLine = oembedFailureMessage(reasons);
  return {
    ok: created.length > 0 || published > 0 || products.created + products.linked > 0,
    message: `${parts.join(", ") || "Nada novo para importar"}.${productsLine ? ` ${productsLine}` : ""}${tiktokLine ? ` ${tiktokLine}` : ""}`,
    summary: { created, duplicates, invalid, failed },
  };
}

/** Explica por que o TikTok não devolveu os dados, pelo código que ele respondeu. */
function oembedFailureMessage(reasons: Map<OembedFailure, number>) {
  if (!reasons.size) return "";
  let blocked = 0;
  let notFound = 0;
  let empty = 0;
  const codes: string[] = [];
  for (const [r, n] of reasons) {
    if (isBlockedReason(r)) blocked += n;
    else if (r === "invalid") empty += n;
    else notFound += n;
    codes.push(`${r === "network" ? "sem resposta" : r === "invalid" ? "resposta vazia" : `código ${r}`}: ${n}`);
  }
  const lines: string[] = [];
  if (blocked) lines.push(`Em ${blocked} o TikTok recusou ou não respondeu à consulta do servidor, o que não quer dizer que o vídeo sumiu. Tente de novo em alguns minutos.`);
  if (empty) lines.push(`Em ${empty} o TikTok respondeu sem o título e o @ do criador.`);
  if (notFound) lines.push(`Em ${notFound} o TikTok disse que não achou o vídeo (privado, removido ou link incompleto).`);
  return `${lines.join(" ")} (${codes.join(", ")})`;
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
