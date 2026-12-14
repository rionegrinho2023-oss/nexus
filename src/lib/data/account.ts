import "server-only";
import { cache } from "react";
import { getCurrentUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

/**
 * Leituras da conta do usuário logado. Toda consulta passa pelo RLS do banco
 * (a chave usada é a anon + sessão do usuário), e ainda filtramos por user_id.
 */

export const getCurrentProfile = cache(async () => {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("full_name, avatar_url, plan_intent, created_at").eq("id", user.id).maybeSingle();
  return data;
});

export type DashboardData = {
  credits: number;
  subscription: { planName: string; status: string; periodEnd: string | null } | null;
  counts: { favorites: number; projects: number; campaigns: number };
  recentProjects: { id: string; name: string; updated_at: string }[];
  recentCredits: { id: number; amount: number; reason: string; created_at: string }[];
  failed: boolean;
};

export async function getDashboardData(userId: string): Promise<DashboardData> {
  const supabase = await createClient();
  const count = (table: "favorites" | "projects" | "campaigns") =>
    supabase.from(table).select("*", { count: "exact", head: true }).eq("user_id", userId);

  const [credits, sub, fav, proj, camp, recentProjects, recentCredits] = await Promise.all([
    supabase.from("credits").select("balance").eq("user_id", userId).maybeSingle(),
    supabase
      .from("subscriptions")
      .select("status, current_period_end, plans(name)")
      .eq("user_id", userId)
      .in("status", ["active", "trialing", "past_due"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    count("favorites"),
    count("projects"),
    count("campaigns"),
    supabase.from("projects").select("id, name, updated_at").eq("user_id", userId).order("updated_at", { ascending: false }).limit(5),
    supabase.from("credit_transactions").select("id, amount, reason, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(5),
  ]);

  const failed = [credits, sub, fav, proj, camp, recentProjects, recentCredits].some((r) => r.error);
  const plan = sub.data?.plans as { name: string } | { name: string }[] | null | undefined;
  const planName = Array.isArray(plan) ? plan[0]?.name : plan?.name;

  return {
    credits: credits.data?.balance ?? 0,
    subscription: sub.data ? { planName: planName ?? "Plano", status: sub.data.status, periodEnd: sub.data.current_period_end } : null,
    counts: { favorites: fav.count ?? 0, projects: proj.count ?? 0, campaigns: camp.count ?? 0 },
    recentProjects: recentProjects.data ?? [],
    recentCredits: recentCredits.data ?? [],
    failed,
  };
}

export async function listProjects(userId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .select("id, name, description, created_at, updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false })
    .limit(200);
  return { projects: data ?? [], failed: Boolean(error) };
}
