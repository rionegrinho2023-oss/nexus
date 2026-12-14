import "server-only";
import { requireAdmin } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { escapeLike } from "@/lib/validation/catalog";
import { ADMIN_PAGE_SIZE } from "./admin";

export async function listProductsForAdmin(opts: { q?: string; status?: "publicado" | "rascunho"; page: number }) {
  await requireAdmin();
  const supabase = await createClient();
  let query = supabase
    .from("products")
    .select("id, slug, name, price_cents, commission_cents, source_platform, is_published, is_demo, favorites_count, updated_at, category:categories(name)", { count: "exact" });
  if (opts.q) query = query.ilike("name", `%${escapeLike(opts.q)}%`);
  if (opts.status) query = query.eq("is_published", opts.status === "publicado");
  const from = (opts.page - 1) * ADMIN_PAGE_SIZE;
  const { data, count, error } = await query.order("updated_at", { ascending: false }).range(from, from + ADMIN_PAGE_SIZE - 1);
  return {
    products: (data ?? []) as unknown as {
      id: string;
      slug: string;
      name: string;
      price_cents: number;
      commission_cents: number;
      source_platform: string;
      is_published: boolean;
      is_demo: boolean;
      favorites_count: number;
      updated_at: string;
      category: { name: string } | null;
    }[],
    total: count ?? 0,
    failed: Boolean(error),
  };
}

export async function getProductForAdmin(id: string) {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select(
      `id, slug, name, description, image_url, affiliate_program_url, price_cents, commission_cents, source_platform, product_type,
       is_published, is_demo, category_id,
       videos(id, title, video_url, duration_seconds, format, is_downloadable, created_at),
       materials:promo_materials(id, title, kind, file_url, is_downloadable, created_at)`,
    )
    .eq("id", id)
    .maybeSingle();
  return data as unknown as AdminProduct | null;
}

export type AdminProduct = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  image_url: string | null;
  affiliate_program_url: string | null;
  price_cents: number;
  commission_cents: number;
  source_platform: string;
  product_type: "physical" | "digital";
  is_published: boolean;
  is_demo: boolean;
  category_id: string | null;
  videos: { id: string; title: string; video_url: string | null; duration_seconds: number | null; format: string | null; is_downloadable: boolean; created_at: string }[];
  materials: { id: string; title: string; kind: string; file_url: string | null; is_downloadable: boolean; created_at: string }[];
};

export async function listCategoriesForAdmin() {
  await requireAdmin();
  const supabase = await createClient();
  const [cats, prods] = await Promise.all([
    supabase.from("categories").select("id, slug, name, sort_order").order("sort_order").order("name"),
    supabase.from("products").select("category_id"),
  ]);
  const counts = new Map<string, number>();
  for (const p of prods.data ?? []) if (p.category_id) counts.set(p.category_id, (counts.get(p.category_id) ?? 0) + 1);
  return { categories: (cats.data ?? []).map((c) => ({ ...c, products: counts.get(c.id) ?? 0 })), failed: Boolean(cats.error) };
}
