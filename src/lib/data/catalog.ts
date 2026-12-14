import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { escapeLike, type MarketplaceFilters } from "@/lib/validation/catalog";

/**
 * Leituras do catálogo. Sempre com a sessão do usuário: o RLS só devolve
 * produtos publicados (admin vê tudo, mas aqui filtramos publicados também).
 */

export const PRODUCT_CARD_FIELDS =
  "id, slug, name, image_url, price_cents, commission_cents, source_platform, product_type, is_demo, favorites_count, category:categories(name, slug)";

export type ProductCard = {
  id: string;
  slug: string;
  name: string;
  image_url: string | null;
  price_cents: number | null;
  commission_cents: number | null;
  source_platform: string;
  product_type: "physical" | "digital";
  is_demo: boolean;
  favorites_count: number;
  category: { name: string; slug: string } | null;
};

export const PAGE_SIZE = 24;

export const listCategories = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.from("categories").select("id, slug, name, sort_order").order("sort_order").order("name");
  return data ?? [];
});

export async function listProducts(filters: MarketplaceFilters) {
  const supabase = await createClient();
  const categories = await listCategories();
  const category = filters.categoria ? categories.find((c) => c.slug === filters.categoria) : undefined;

  let query = supabase.from("products").select(PRODUCT_CARD_FIELDS, { count: "exact" }).eq("is_published", true);
  if (filters.q) query = query.ilike("name", `%${escapeLike(filters.q)}%`);
  if (filters.categoria) query = category ? query.eq("category_id", category.id) : query.eq("id", "00000000-0000-0000-0000-000000000000");
  if (filters.tipo) query = query.eq("product_type", filters.tipo);
  if (filters.plataforma) query = query.eq("source_platform", filters.plataforma);

  switch (filters.ordenar) {
    case "comissao":
      query = query.order("commission_cents", { ascending: false, nullsFirst: false });
      break;
    case "menor-preco":
      query = query.order("price_cents", { ascending: true, nullsFirst: false });
      break;
    case "maior-preco":
      query = query.order("price_cents", { ascending: false, nullsFirst: false });
      break;
    case "recentes":
      query = query.order("created_at", { ascending: false });
      break;
    default:
      query = query.order("popularity", { ascending: false }).order("favorites_count", { ascending: false });
  }
  const from = (filters.pagina - 1) * PAGE_SIZE;
  const { data, count, error } = await query.order("id").range(from, from + PAGE_SIZE - 1);
  return { products: (data ?? []) as unknown as ProductCard[], total: count ?? 0, failed: Boolean(error) };
}

export async function getFavoriteIds(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("favorites").select("product_id").eq("user_id", userId);
  return new Set((data ?? []).map((f) => f.product_id as string));
}

export async function listFavoriteProducts(userId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("favorites")
    .select(`created_at, product:products(${PRODUCT_CARD_FIELDS})`)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(200);
  const products = (data ?? []).map((f) => f.product as unknown as ProductCard | null).filter((p): p is ProductCard => Boolean(p));
  return { products, failed: Boolean(error) };
}

export type ProductDetail = ProductCard & {
  description: string | null;
  affiliate_program_url: string | null;
  videos: {
    id: string;
    title: string;
    description: string | null;
    duration_seconds: number | null;
    format: string | null;
    style: string | null;
    video_url: string | null;
    thumbnail_url: string | null;
    is_downloadable: boolean;
  }[];
  materials: { id: string; title: string; kind: string; file_url: string | null; is_downloadable: boolean }[];
};

export async function getProductBySlug(slug: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select(
      `${PRODUCT_CARD_FIELDS}, description, affiliate_program_url,
       videos(id, title, description, duration_seconds, format, style, video_url, thumbnail_url, is_downloadable, created_at),
       materials:promo_materials(id, title, kind, file_url, is_downloadable, created_at)`,
    )
    .eq("slug", slug)
    .eq("is_published", true)
    .maybeSingle();
  return data as unknown as ProductDetail | null;
}

export async function getUserProductState(userId: string, productId: string) {
  const supabase = await createClient();
  const [fav, link] = await Promise.all([
    supabase.from("favorites").select("product_id").eq("user_id", userId).eq("product_id", productId).maybeSingle(),
    supabase.from("affiliate_links").select("url").eq("user_id", userId).eq("product_id", productId).maybeSingle(),
  ]);
  return { isFavorite: Boolean(fav.data), affiliateUrl: (link.data?.url as string | undefined) ?? null };
}

export type VideoItem = ProductDetail["videos"][number] & {
  product: { name: string; slug: string; is_demo: boolean; category_id: string | null } | null;
};

export async function listVideos(opts: { q?: string; formato?: string; categoria?: string; pagina: number }) {
  const supabase = await createClient();
  const categories = await listCategories();
  let query = supabase
    .from("videos")
    .select(
      "id, title, description, duration_seconds, format, style, video_url, thumbnail_url, is_downloadable, product:products!inner(name, slug, is_demo, category_id, is_published)",
      { count: "exact" },
    )
    .eq("product.is_published", true);
  if (opts.q) query = query.ilike("title", `%${escapeLike(opts.q)}%`);
  if (opts.formato) query = query.eq("format", opts.formato);
  if (opts.categoria) {
    const cat = categories.find((c) => c.slug === opts.categoria);
    query = query.eq("product.category_id", cat?.id ?? "00000000-0000-0000-0000-000000000000");
  }
  const from = (opts.pagina - 1) * PAGE_SIZE;
  const { data, count, error } = await query.order("created_at", { ascending: false }).range(from, from + PAGE_SIZE - 1);
  return { videos: (data ?? []) as unknown as VideoItem[], total: count ?? 0, failed: Boolean(error) };
}

export async function listTrendingProducts(limit = 4) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select(PRODUCT_CARD_FIELDS)
    .eq("is_published", true)
    .order("popularity", { ascending: false })
    .order("favorites_count", { ascending: false })
    .limit(limit);
  return (data ?? []) as unknown as ProductCard[];
}
