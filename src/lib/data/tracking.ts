import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSiteUrl } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { generateCode, trackingPath } from "@/lib/tracking";

export type TrackingLinkRow = {
  id: string;
  code: string;
  label: string | null;
  is_active: boolean;
  created_at: string;
  creative_asset_id: string | null;
  url: string;
  clicks: number;
  lastClick: string | null;
};

/** Cria um link rastreável. Repete com outro código se houver colisão (muito improvável). */
export async function insertTrackingLink(
  supabase: SupabaseClient,
  input: { userId: string; productId: string; destination: string; label?: string | null; creativeId?: string | null },
) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await supabase
      .from("tracking_links")
      .insert({
        code: generateCode(),
        user_id: input.userId,
        product_id: input.productId,
        destination_url: input.destination,
        label: input.label || null,
        creative_asset_id: input.creativeId ?? null,
      })
      .select("id, code")
      .single();
    if (!error) return { id: data.id as string, code: data.code as string };
    if (error.code !== "23505") return null;
  }
  return null;
}

export async function getClickCounts(supabase: SupabaseClient) {
  const { data } = await supabase.rpc("link_click_counts");
  const map = new Map<string, { clicks: number; lastClick: string | null }>();
  for (const r of (data ?? []) as { tracking_link_id: string; clicks: number; last_click: string | null }[]) {
    map.set(r.tracking_link_id, { clicks: Number(r.clicks), lastClick: r.last_click });
  }
  return map;
}

/** Links rastreáveis do usuário para um produto (sem os de testes do Laboratório). */
export async function getProductTrackingLinks(userId: string, productId: string): Promise<TrackingLinkRow[]> {
  const supabase = await createClient();
  const [{ data }, counts] = await Promise.all([
    supabase
      .from("tracking_links")
      .select("id, code, label, is_active, created_at, creative_asset_id")
      .eq("user_id", userId)
      .eq("product_id", productId)
      .is("creative_asset_id", null)
      .order("created_at", { ascending: false })
      .limit(20),
    getClickCounts(supabase),
  ]);
  const base = getSiteUrl();
  return (data ?? []).map((l) => ({
    ...(l as Omit<TrackingLinkRow, "url" | "clicks" | "lastClick">),
    url: base + trackingPath(l.code as string),
    clicks: counts.get(l.id as string)?.clicks ?? 0,
    lastClick: counts.get(l.id as string)?.lastClick ?? null,
  }));
}
