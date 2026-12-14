import "server-only";
import { createClient } from "@/lib/supabase/server";
import { signedVideoUrls } from "@/lib/video/service";

export type VideoRow = {
  id: string;
  prompt: string;
  image_url: string;
  duration_seconds: number;
  status: "queued" | "processing" | "done" | "failed";
  video_path: string | null;
  error_message: string | null;
  created_at: string;
  product: { name: string; slug: string } | null;
  url: string | null;
};

/** Produtos publicados com foto, para o formulário do vídeo de IA. */
export async function listVideoProductOptions() {
  const supabase = await createClient();
  const { data } = await supabase.from("products").select("id, name, image_url").eq("is_published", true).order("name").limit(300);
  return (data ?? []).map((p) => ({ ...p, image_url: typeof p.image_url === "string" && p.image_url.startsWith("https://") ? p.image_url : null }));
}

/** Vídeos do usuário logado (RLS), com link temporário para os prontos. */
export async function listVideos(userId: string, limit = 20): Promise<{ videos: VideoRow[]; failed: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("video_generations")
    .select("id, prompt, image_url, duration_seconds, status, video_path, error_message, created_at, product:products(name, slug)")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) return { videos: [], failed: true };
  const rows = (data ?? []) as unknown as Omit<VideoRow, "url">[];
  const paths = rows.filter((r) => r.status === "done" && r.video_path).map((r) => r.video_path as string);
  const urls = paths.length ? await signedVideoUrls(paths) : new Map<string, string>();
  return { videos: rows.map((r) => ({ ...r, url: r.video_path ? (urls.get(r.video_path) ?? null) : null })), failed: false };
}

/** Saldo de vídeos (créditos) do usuário logado. */
export async function getVideoBalance(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("credits").select("balance").eq("user_id", userId).maybeSingle();
  return (data?.balance as number | undefined) ?? 0;
}
