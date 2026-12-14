import "server-only";
import { requireAdmin } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { viralSearchTerm, type ViralOrder, type ViralPeriod } from "@/lib/validation/catalog";
import { metricsFromRow, type ViralMetrics, type ViralMetricsRow } from "@/lib/viral/metrics";
import { tiktokVideoUrl } from "@/lib/viral/tiktok";
import { listCategories, PAGE_SIZE } from "./catalog";

/**
 * Vitrine viral. Leitura com a sessão do usuário: o RLS só devolve vídeos publicados e,
 * no produto ligado, só produto publicado (senão vem null).
 */

const BASE_FIELDS =
  "id, tiktok_video_id, author_handle, title, notes, shop_url, is_published, created_at, updated_at, product:products(id, slug, name, image_url, commission_cents), category:categories(name, slug)";
const FIELDS = `${BASE_FIELDS}, thumbnail_url, revenue_cents, sales_count, views_count, likes_count, metrics_source, metrics_collected_on`;
/** Com a marca "feito com IA" (migração 20261214130000). Sem ela, cai para FIELDS. */
const AI_FIELDS = `${FIELDS}, made_with_ai`;

/**
 * Enquanto a migração 20261214090000 não roda no banco, as colunas novas não existem.
 * Aí a vitrine continua funcionando, só sem métricas e sem transcrição.
 */
function missingColumn(error: { code?: string; message?: string } | null) {
  return Boolean(error && (error.code === "42703" || error.code === "PGRST204" || /column .* does not exist/i.test(error.message ?? "")));
}

type Row = ViralMetricsRow & {
  id: string;
  tiktok_video_id: string;
  author_handle: string;
  title: string;
  notes: string | null;
  shop_url: string | null;
  is_published: boolean;
  created_at: string;
  updated_at: string;
  thumbnail_url?: string | null;
  made_with_ai?: boolean;
  product: { id: string; slug: string; name: string; image_url: string | null; commission_cents: number | null } | null;
  category: { name: string; slug: string } | null;
};

type MetricKeys = keyof ViralMetricsRow;
export type ViralVideo = Omit<Row, "shop_url" | MetricKeys> & { hasShopLink: boolean; tiktokUrl: string; clicks: number; metrics: ViralMetrics };

/** Limite de vídeos lidos para ordenar por cliques (a vitrine é curada pelo admin). */
const MAX_SCAN = 500;

async function clickMap(days = 30) {
  const supabase = await createClient();
  const { data } = await supabase.rpc("viral_ranking", { p_days: days });
  const map = new Map<string, number>();
  for (const r of (data ?? []) as { video_id: string; clicks: number | string }[]) map.set(r.video_id, Number(r.clicks));
  return map;
}

function toVideo(r: Row, clicks: Map<string, number>): ViralVideo {
  /* eslint-disable @typescript-eslint/no-unused-vars */
  const { shop_url, revenue_cents, sales_count, views_count, likes_count, metrics_source, metrics_collected_on, ...rest } = r;
  /* eslint-enable @typescript-eslint/no-unused-vars */
  return {
    ...rest,
    hasShopLink: Boolean(shop_url),
    tiktokUrl: tiktokVideoUrl(r.author_handle, r.tiktok_video_id),
    clicks: clicks.get(r.id) ?? 0,
    metrics: metricsFromRow(r),
  };
}

/** Ordem por métrica cadastrada pelo admin: coluna no banco. Vídeo sem o número fica no fim. */
const METRIC_ORDER: Partial<Record<ViralOrder, string>> = {
  faturamento: "revenue_cents",
  vendas: "sales_count",
  views: "views_count",
  likes: "likes_count",
};

const NO_MATCH = "00000000-0000-0000-0000-000000000000";

export type ViralListOptions = {
  q?: string;
  categoria?: string;
  periodo?: ViralPeriod;
  ia?: boolean;
  ordem: ViralOrder;
  pagina: number;
};

/** Ids dos produtos publicados cujo nome bate com a busca (para achar o vídeo pelo produto). */
async function productIdsMatching(term: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("products").select("id").ilike("name", `%${term}%`).limit(200);
  return (data ?? []).map((r) => r.id as string);
}

export async function listViralVideos(opts: ViralListOptions) {
  const supabase = await createClient();
  const term = opts.q ? viralSearchTerm(opts.q) : "";
  const [categories, productIds] = await Promise.all([listCategories(), term ? productIdsMatching(term) : Promise.resolve([] as string[])]);
  const category = opts.categoria ? categories.find((c) => c.slug === opts.categoria) : undefined;
  const since = opts.periodo ? new Date(Date.now() - Number(opts.periodo) * 86_400_000).toISOString() : null;
  const metricColumn = METRIC_ORDER[opts.ordem];

  const from = (opts.pagina - 1) * PAGE_SIZE;
  const run = (fields: string) => {
    const hasAi = fields === AI_FIELDS;
    const hasMetrics = fields !== BASE_FIELDS;
    let query = supabase.from("viral_videos").select(fields, { count: "exact" }).eq("is_published", true);
    if (term) {
      // Busca no título, no texto do admin, no que é falado no vídeo e no nome do produto.
      const like = `"%${term}%"`;
      const parts = [`title.ilike.${like}`, `notes.ilike.${like}`];
      if (hasMetrics) parts.push(`transcript.ilike.${like}`);
      if (productIds.length) parts.push(`product_id.in.(${productIds.join(",")})`);
      query = query.or(parts.join(","));
    }
    if (opts.categoria) query = category ? query.eq("category_id", category.id) : query.eq("id", NO_MATCH);
    if (since) query = query.gte("created_at", since);
    // Antes da migração do "feito com IA", o filtro não acha nada (em vez de mostrar tudo).
    if (opts.ia) query = hasAi ? query.eq("made_with_ai", true) : query.eq("id", NO_MATCH);
    if (metricColumn && hasMetrics) query = query.order(metricColumn, { ascending: false, nullsFirst: false });
    query = query.order("created_at", { ascending: false }).order("id");
    return opts.ordem === "cliques" ? query.range(0, MAX_SCAN - 1) : query.range(from, from + PAGE_SIZE - 1);
  };
  const [first, clicks] = await Promise.all([run(AI_FIELDS), clickMap()]);
  let result = first;
  if (missingColumn(result.error)) result = await run(FIELDS);
  if (missingColumn(result.error)) result = await run(BASE_FIELDS);
  const { data, count, error } = result;
  let videos = ((data ?? []) as unknown as Row[]).map((r) => toVideo(r, clicks));
  if (opts.ordem === "cliques") {
    videos = videos.sort((a, b) => b.clicks - a.clicks).slice(from, from + PAGE_SIZE);
  }
  return { videos, total: Math.min(count ?? 0, opts.ordem === "cliques" ? MAX_SCAN : Number.MAX_SAFE_INTEGER), failed: Boolean(error) };
}

export async function listViralVideosForProduct(productId: string) {
  const supabase = await createClient();
  const run = (fields: string) =>
    supabase.from("viral_videos").select(fields).eq("is_published", true).eq("product_id", productId).order("created_at", { ascending: false }).limit(6);
  const [first, clicks] = await Promise.all([run(FIELDS), clickMap()]);
  const { data } = missingColumn(first.error) ? await run(BASE_FIELDS) : first;
  return ((data ?? []) as unknown as Row[]).map((r) => toVideo(r, clicks));
}

export async function listViralVideosForAdmin(page: number) {
  await requireAdmin();
  const supabase = await createClient();
  const from = (page - 1) * PAGE_SIZE;
  const run = (fields: string) =>
    supabase.from("viral_videos").select(fields, { count: "exact" }).order("created_at", { ascending: false }).range(from, from + PAGE_SIZE - 1);
  const [first, clicks] = await Promise.all([run(FIELDS), clickMap()]);
  const { data, count, error } = missingColumn(first.error) ? await run(BASE_FIELDS) : first;
  return {
    videos: ((data ?? []) as unknown as Row[]).map((r) => ({ ...toVideo(r, clicks), shop_url: r.shop_url })),
    total: count ?? 0,
    failed: Boolean(error),
  };
}

export async function listProductOptionsForAdmin() {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase.from("products").select("id, name, is_published").order("name").limit(1000);
  return data ?? [];
}

export type ViralVideoDetail = ViralVideo & { transcript: string | null };

/** Um vídeo publicado (ou qualquer um, para o admin), com a transcrição. Null se não existir. */
export async function getViralVideo(id: string): Promise<ViralVideoDetail | null> {
  const supabase = await createClient();
  const run = (fields: string) => supabase.from("viral_videos").select(fields).eq("id", id).maybeSingle();
  const [first, clicks] = await Promise.all([run(`${AI_FIELDS}, transcript`), clickMap()]);
  let result = first;
  if (missingColumn(result.error)) result = await run(`${FIELDS}, transcript`);
  if (missingColumn(result.error)) result = await run(BASE_FIELDS);
  const { data } = result;
  if (!data) return null;
  const row = data as unknown as Row & { transcript: string | null };
  return { ...toVideo(row, clicks), transcript: row.transcript ?? null };
}

/** Dados do vídeo para o admin editar métricas e transcrição. */
export async function getViralVideoForAdmin(id: string) {
  await requireAdmin();
  const supabase = await createClient();
  const fields = "id, title, author_handle, tiktok_video_id, transcript, revenue_cents, sales_count, views_count, likes_count, metrics_source, metrics_collected_on";
  const run = (f: string) => supabase.from("viral_videos").select(f).eq("id", id).maybeSingle();
  const first = await run(`${fields}, made_with_ai`);
  const { data } = missingColumn(first.error) ? await run(fields) : first;
  return data as unknown as
    | (ViralMetricsRow & { id: string; title: string; author_handle: string; tiktok_video_id: string; transcript: string | null; made_with_ai?: boolean })
    | null;
}

export type ViralInsight = {
  resumo: string;
  gancho: string;
  estrutura: string;
  cta: string;
  como_replicar: string[];
};

/** Insight guardado do vídeo, se ainda vale (o vídeo não mudou depois). */
export async function getStoredViralInsight(videoId: string, videoUpdatedAt: string): Promise<ViralInsight | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("viral_video_insights").select("content, video_updated_at").eq("video_id", videoId).maybeSingle();
  if (!data) return null;
  if (new Date(data.video_updated_at as string).getTime() < new Date(videoUpdatedAt).getTime()) return null;
  return data.content as ViralInsight;
}

/** Quem não assina vê os vídeos mais novos da vitrine (os "achados do dia"); o resto fica borrado. */
export const FREE_VIRAL_VIDEOS = 3;

/** Ids dos vídeos liberados para quem não assina: os FREE_VIRAL_VIDEOS publicados mais recentes. */
export async function listFreeViralVideoIds(): Promise<Set<string>> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("viral_videos")
    .select("id")
    .eq("is_published", true)
    .order("created_at", { ascending: false })
    .order("id")
    .limit(FREE_VIRAL_VIDEOS);
  return new Set((data ?? []).map((r) => r.id as string));
}
