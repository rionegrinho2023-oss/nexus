import "server-only";
import { createClient } from "@/lib/supabase/server";
import { PRODUCT_CARD_FIELDS, type ProductCard } from "@/lib/data/catalog";

export type RadarItem = { product: ProductCard; clicks: number; newFavorites: number; promoters: number };

/** Produtos com atividade real no NEXUS no período (só totais, nada por usuário). */
export async function getRadar(days: number): Promise<RadarItem[] | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("radar_products", { p_days: days });
  if (error) return null;
  const rows = ((data ?? []) as { product_id: string; clicks: number; new_favorites: number; promoters: number }[])
    .map((r) => ({ id: r.product_id, clicks: Number(r.clicks), newFavorites: Number(r.new_favorites), promoters: Number(r.promoters) }))
    .filter((r) => r.clicks + r.newFavorites + r.promoters > 0)
    .sort((a, b) => b.clicks - a.clicks || b.newFavorites - a.newFavorites || b.promoters - a.promoters)
    .slice(0, 20);
  if (!rows.length) return [];
  const { data: products } = await supabase.from("products").select(PRODUCT_CARD_FIELDS).in("id", rows.map((r) => r.id));
  const byId = new Map(((products ?? []) as unknown as ProductCard[]).map((p) => [p.id, p]));
  return rows.flatMap((r) => {
    const product = byId.get(r.id);
    return product ? [{ product, clicks: r.clicks, newFavorites: r.newFavorites, promoters: r.promoters }] : [];
  });
}
