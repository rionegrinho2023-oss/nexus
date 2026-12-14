import "server-only";
import { requireAdmin } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { escapeLike } from "@/lib/validation/catalog";
import { tiktokVideoUrl } from "@/lib/viral/tiktok";
import { listCategories, PAGE_SIZE } from "./catalog";

/**
 * Vitrine viral. Leitura com a sessão do usuário: o RLS só devolve vídeos publicados e,
 * no produto ligado, só produto publicado (senão vem null).
 */

const FIELDS =
  "id, tiktok_video_id, author_handle, title, notes, shop_url, is_published, created_at, product:products(id, slug, name, image_url, commission_cents), category:categories(name, slug)";

type Row = {
  id: string;
  tiktok_video_id: string;
  author_handle: string;
  title: string;
  notes: string | null;
  shop_url: string | null;
  is_published: boolean;
  created_at: string;
  product: { id: string; slug: string; name: string; image_url: string | null; commission_cents: number } | null;
  category: { name: string; slug: string } | null;
};

export type ViralVideo = Omit<Row, "shop_url"> & { hasShopLink: boolean; tiktokUrl: string; clicks: number };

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
  const { shop_url, ...rest } = r;
  return { ...rest, hasShopLink: Boolean(shop_url), tiktokUrl: tiktokVideoUrl(r.author_handle, r.tiktok_video_id), clicks: clicks.get(r.id) ?? 0 };
}

export async function listViralVideos(opts: { q?: string; categoria?: string; ordem: "cliques" | "recentes"; pagina: number }) {
  const supabase = await createClient();
  const categories = await listCategories();
  const category = opts.categoria ? categories.find((c) => c.slug === opts.categoria) : undefined;

  let query = supabase.from("viral_videos").select(FIELDS, { count: "exact" }).eq("is_published", true);
  if (opts.q) query = query.ilike("title", `%${escapeLike(opts.q)}%`);
  if (opts.categoria) query = category ? query.eq("category_id", category.id) : query.eq("id", "00000000-0000-0000-0000-000000000000");
  query = query.order("created_at", { ascending: false }).order("id");

  const from = (opts.pagina - 1) * PAGE_SIZE;
  const [{ data, count, error }, clicks] = await Promise.all([
    opts.ordem === "recentes" ? query.range(from, from + PAGE_SIZE - 1) : query.range(0, MAX_SCAN - 1),
    clickMap(),
  ]);
  let videos = ((data ?? []) as unknown as Row[]).map((r) => toVideo(r, clicks));
  if (opts.ordem === "cliques") {
    videos = videos.sort((a, b) => b.clicks - a.clicks).slice(from, from + PAGE_SIZE);
  }
  return { videos, total: Math.min(count ?? 0, opts.ordem === "cliques" ? MAX_SCAN : Number.MAX_SAFE_INTEGER), failed: Boolean(error) };
}

export async function listViralVideosForProduct(productId: string) {
  const supabase = await createClient();
  const [{ data }, clicks] = await Promise.all([
    supabase.from("viral_videos").select(FIELDS).eq("is_published", true).eq("product_id", productId).order("created_at", { ascending: false }).limit(6),
    clickMap(),
  ]);
  return ((data ?? []) as unknown as Row[]).map((r) => toVideo(r, clicks));
}

export async function listViralVideosForAdmin(page: number) {
  await requireAdmin();
  const supabase = await createClient();
  const from = (page - 1) * PAGE_SIZE;
  const [{ data, count, error }, clicks] = await Promise.all([
    supabase.from("viral_videos").select(`${FIELDS}, updated_at`, { count: "exact" }).order("created_at", { ascending: false }).range(from, from + PAGE_SIZE - 1),
    clickMap(),
  ]);
  return {
    videos: ((data ?? []) as unknown as (Row & { updated_at: string })[]).map((r) => ({ ...toVideo(r, clicks), shop_url: r.shop_url })),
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
