import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { AutopilotOutput, ProductContext, StudioOutput } from "@/lib/ai/prompts";

/** Produtos publicados para escolher no Studio e no Autopilot. */
export async function listProductOptions() {
  const supabase = await createClient();
  const { data } = await supabase.from("products").select("id, name").eq("is_published", true).order("name").limit(300);
  return data ?? [];
}

/** Contexto de um produto publicado para a IA. Null se não existir ou não estiver publicado. */
export async function getProductContext(productId: string): Promise<ProductContext | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select("name, description, price_cents, source_platform, product_type, category:categories(name)")
    .eq("id", productId)
    .eq("is_published", true)
    .maybeSingle();
  if (!data) return null;
  const category = (data.category as unknown as { name: string } | null)?.name ?? null;
  return { ...data, category };
}

export type Generation = {
  id: string;
  kind: string;
  created_at: string;
  input: { tone?: string; about?: string; audience?: string };
  output: StudioOutput;
  product: { name: string; slug: string } | null;
};

export async function listGenerations(userId: string, limit = 20) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ai_generations")
    .select("id, kind, created_at, input, output, product:products(name, slug)")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return { generations: (data ?? []) as unknown as Generation[], failed: Boolean(error) };
}

export type CampaignContent = AutopilotOutput & { dias?: number; objetivo?: string };

export type Campaign = {
  id: string;
  name: string;
  status: "draft" | "active" | "archived";
  platform: string | null;
  audience: string | null;
  style: string | null;
  created_at: string;
  content: CampaignContent;
  product: { name: string; slug: string } | null;
};

const CAMPAIGN_FIELDS = "id, name, status, platform, audience, style, created_at, content, product:products(name, slug)";

export async function listCampaigns(userId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("campaigns")
    .select(CAMPAIGN_FIELDS)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);
  return { campaigns: (data ?? []) as unknown as Campaign[], failed: Boolean(error) };
}

export async function getCampaign(userId: string, id: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("campaigns").select(CAMPAIGN_FIELDS).eq("user_id", userId).eq("id", id).maybeSingle();
  return (data as unknown as Campaign | null) ?? null;
}
