import "server-only";
import { requireAdmin } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

/** Toda leitura admin passa por requireAdmin() aqui E pela checagem is_admin() dentro das funções do banco. */

export type AdminOverview = {
  users: number;
  admins: number;
  active_subscriptions: number;
  products: number;
  campaigns: number;
  projects: number;
  credits_consumed: number;
};

export async function getAdminOverview() {
  await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_overview");
  return { overview: (data as AdminOverview | null) ?? null, failed: Boolean(error) };
}

export type AdminUserRow = {
  id: string;
  email: string;
  full_name: string | null;
  role: "user" | "admin";
  plan_id: string | null;
  subscription_status: string | null;
  credits: number;
  created_at: string;
};

export const ADMIN_PAGE_SIZE = 25;

export async function listUsersForAdmin(page: number) {
  const admin = await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_list_users", {
    p_limit: ADMIN_PAGE_SIZE + 1,
    p_offset: (page - 1) * ADMIN_PAGE_SIZE,
  });
  const rows = (data as AdminUserRow[] | null) ?? [];
  return { users: rows.slice(0, ADMIN_PAGE_SIZE), hasMore: rows.length > ADMIN_PAGE_SIZE, failed: Boolean(error), currentAdminId: admin.id };
}

export async function listAdminLogs(page: number) {
  await requireAdmin();
  const supabase = await createClient();
  const from = (page - 1) * ADMIN_PAGE_SIZE;
  const { data, error } = await supabase
    .from("admin_logs")
    .select("id, admin_id, action, target_type, target_id, details, created_at")
    .order("created_at", { ascending: false })
    .range(from, from + ADMIN_PAGE_SIZE);
  const rows = data ?? [];
  return { logs: rows.slice(0, ADMIN_PAGE_SIZE), hasMore: rows.length > ADMIN_PAGE_SIZE, failed: Boolean(error) };
}

export function parsePage(value: string | string[] | undefined) {
  const n = Number(Array.isArray(value) ? value[0] : value);
  return Number.isInteger(n) && n >= 1 && n <= 10_000 ? n : 1;
}
