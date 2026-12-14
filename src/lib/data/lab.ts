import "server-only";
import { getSiteUrl } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { trackingPath } from "@/lib/tracking";
import { getClickCounts } from "./tracking";

export type LabTest = { id: string; name: string; status: "running" | "finished"; created_at: string; product: { id: string; name: string; slug: string } | null };

export async function listTests(userId: string): Promise<LabTest[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("creative_tests")
    .select("id, name, status, created_at, product:products(id, name, slug)")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(100);
  return (data ?? []).map((t) => ({ ...(t as unknown as LabTest), product: (Array.isArray(t.product) ? t.product[0] : t.product) ?? null }));
}

export async function getTest(userId: string, testId: string) {
  const supabase = await createClient();
  const { data: test } = await supabase
    .from("creative_tests")
    .select("id, name, status, created_at, product:products(id, name, slug)")
    .eq("user_id", userId)
    .eq("id", testId)
    .maybeSingle();
  if (!test) return null;
  const { data: assets } = await supabase.from("creative_assets").select("id, title, body, created_at").eq("test_id", testId).eq("user_id", userId).order("created_at");
  const ids = (assets ?? []).map((a) => a.id as string);
  const [{ data: links }, { data: results }, counts] = await Promise.all([
    ids.length ? supabase.from("tracking_links").select("id, code, is_active, creative_asset_id").eq("user_id", userId).in("creative_asset_id", ids) : Promise.resolve({ data: [] as { id: string; code: string; is_active: boolean; creative_asset_id: string }[] }),
    supabase.rpc("analytics_by_creative", { p_test: testId }),
    getClickCounts(supabase),
  ]);
  const base = getSiteUrl();
  const resultBy = new Map(((results ?? []) as { creative_asset_id: string; clicks: number; conversions: number; revenue_cents: number }[]).map((r) => [r.creative_asset_id, r]));
  const variants = (assets ?? []).map((a) => {
    const link = (links ?? []).find((l) => l.creative_asset_id === a.id);
    const r = resultBy.get(a.id as string);
    return {
      id: a.id as string,
      title: a.title as string,
      body: (a.body as string | null) ?? "",
      link: link ? { id: link.id as string, url: base + trackingPath(link.code as string), isActive: link.is_active as boolean } : null,
      clicks: Number(r?.clicks ?? (link ? (counts.get(link.id as string)?.clicks ?? 0) : 0)),
      conversions: Number(r?.conversions ?? 0),
      revenueCents: Number(r?.revenue_cents ?? 0),
    };
  });
  const product = (Array.isArray(test.product) ? test.product[0] : test.product) as LabTest["product"];
  return { test: { ...(test as unknown as LabTest), product }, variants };
}

