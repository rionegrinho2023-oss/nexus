import "server-only";
import { fillDays, totals } from "@/lib/analytics";
import { createClient } from "@/lib/supabase/server";

export type ProductStat = { productId: string; name: string; slug: string; clicks: number; conversions: number; revenueCents: number };

export async function getAnalytics(days: number) {
  const supabase = await createClient();
  const [daily, byProduct] = await Promise.all([supabase.rpc("analytics_daily", { p_days: days }), supabase.rpc("analytics_by_product", { p_days: days })]);
  if (daily.error || byProduct.error) return null;
  const points = fillDays(daily.data ?? [], days);
  const rows = (byProduct.data ?? []) as { product_id: string; clicks: number; conversions: number; revenue_cents: number }[];
  const names = await productNames(rows.map((r) => r.product_id));
  const products: ProductStat[] = rows.map((r) => ({
    productId: r.product_id,
    name: names.get(r.product_id)?.name ?? "Produto removido",
    slug: names.get(r.product_id)?.slug ?? "",
    clicks: Number(r.clicks),
    conversions: Number(r.conversions),
    revenueCents: Number(r.revenue_cents),
  }));
  return { points, totals: totals(points), products };
}

export async function productNames(ids: string[]) {
  const map = new Map<string, { name: string; slug: string }>();
  const unique = [...new Set(ids)].filter(Boolean);
  if (!unique.length) return map;
  const supabase = await createClient();
  const { data } = await supabase.from("products").select("id, name, slug").in("id", unique);
  for (const p of data ?? []) map.set(p.id as string, { name: p.name as string, slug: p.slug as string });
  return map;
}

/** Produtos em que o usuário salvou link de afiliado (os que ele divulga). */
export async function getPromotedProducts(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("affiliate_links")
    .select("url, product:products!inner(id, name, slug, is_published)")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(200);
  return (data ?? [])
    .map((r) => ({ url: r.url as string, product: (Array.isArray(r.product) ? r.product[0] : r.product) as { id: string; name: string; slug: string; is_published: boolean } }))
    .filter((r) => r.product?.is_published)
    .map((r) => ({ id: r.product.id, name: r.product.name, slug: r.product.slug, affiliateUrl: r.url }));
}

/** Vendas registradas manualmente (últimas 30). */
export async function getManualSales(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("analytics_events")
    .select("id, product_id, creative_asset_id, quantity, value_cents, occurred_at")
    .eq("user_id", userId)
    .eq("source", "manual")
    .eq("event_type", "conversion")
    .order("occurred_at", { ascending: false })
    .limit(30);
  const rows = data ?? [];
  const names = await productNames(rows.map((r) => r.product_id as string));
  return rows.map((r) => ({
    id: Number(r.id),
    productName: r.product_id ? (names.get(r.product_id as string)?.name ?? "Produto removido") : "Sem produto",
    quantity: Number(r.quantity),
    valueCents: Number(r.value_cents ?? 0),
    occurredAt: r.occurred_at as string,
    fromLab: Boolean(r.creative_asset_id),
  }));
}
