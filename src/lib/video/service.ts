import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { downloadVideo, pollVideo, submitVideo } from "./provider";
import { isTimedOut, videoStoragePath } from "./rules";

/**
 * Passos do vídeo de IA feitos com a chave de serviço (o usuário não consegue mudar
 * o status nem receber crédito de volta sozinho). Sempre chamar DEPOIS de conferir,
 * com o cliente do usuário (RLS), que o pedido é dele.
 */

export const VIDEO_BUCKET = "ai-videos";

type JobRow = {
  id: string;
  user_id: string;
  prompt: string;
  image_url: string;
  duration_seconds: number;
  status: "queued" | "processing" | "done" | "failed";
  provider_status_url: string | null;
  provider_response_url: string | null;
  created_at: string;
};

async function loadJob(id: string) {
  const db = createAdminClient();
  const { data } = await db
    .from("video_generations")
    .select("id, user_id, prompt, image_url, duration_seconds, status, provider_status_url, provider_response_url, created_at")
    .eq("id", id)
    .maybeSingle();
  return data as JobRow | null;
}

async function fail(id: string, message: string) {
  const { error } = await createAdminClient().rpc("fail_video_generation", { p_id: id, p_message: message });
  if (error) console.error("[video] fail_video_generation:", error.message);
}

/** Envia ao provedor um pedido recém-criado. Se não der, devolve o crédito. */
export async function submitJob(id: string) {
  const job = await loadJob(id);
  if (!job || job.status !== "queued") return;
  const sent = await submitVideo({ imageUrl: job.image_url, prompt: job.prompt, duration: job.duration_seconds });
  if (!sent.ok) {
    await fail(id, sent.error);
    return;
  }
  const { error } = await createAdminClient().rpc("mark_video_submitted", {
    p_id: id,
    p_request_id: sent.requestId,
    p_status_url: sent.statusUrl,
    p_response_url: sent.responseUrl,
  });
  if (error) console.error("[video] mark_video_submitted:", error.message);
}

/** Confere o andamento; quando pronto, guarda o MP4 no Storage do NEXUS. */
export async function refreshJob(id: string) {
  const job = await loadJob(id);
  if (!job || job.status === "done" || job.status === "failed") return;
  if (job.status === "queued") {
    // Envio interrompido no meio: tenta de novo uma vez ou desiste por tempo.
    if (isTimedOut(job.created_at)) await fail(id, "O vídeo demorou demais e foi cancelado. Seu vídeo voltou para o saldo.");
    else await submitJob(id);
    return;
  }
  if (!job.provider_status_url || !job.provider_response_url) {
    await fail(id, "Pedido incompleto. Seu vídeo voltou para o saldo.");
    return;
  }

  const result = await pollVideo(job.provider_status_url, job.provider_response_url);
  if (result.state === "pending") {
    if (isTimedOut(job.created_at)) await fail(id, "O vídeo demorou demais e foi cancelado. Seu vídeo voltou para o saldo.");
    return;
  }
  if (result.state === "failed") {
    await fail(id, `${result.error} Seu vídeo voltou para o saldo.`);
    return;
  }

  const bytes = await downloadVideo(result.videoUrl);
  if (!bytes) {
    if (isTimedOut(job.created_at)) await fail(id, "Não foi possível salvar o vídeo. Seu vídeo voltou para o saldo.");
    return; // tenta salvar de novo na próxima consulta
  }
  const db = createAdminClient();
  const path = videoStoragePath(job.user_id, job.id);
  const { error: upErr } = await db.storage.from(VIDEO_BUCKET).upload(path, bytes, { contentType: "video/mp4", upsert: true });
  if (upErr) {
    console.error("[video] upload:", upErr.message);
    return;
  }
  const { error } = await db.rpc("complete_video_generation", { p_id: id, p_path: path });
  if (error) console.error("[video] complete_video_generation:", error.message);
}

/** Links temporários (1 hora) para assistir e baixar os vídeos prontos. */
export async function signedVideoUrls(paths: string[]) {
  const map = new Map<string, string>();
  if (paths.length === 0) return map;
  try {
    const { data } = await createAdminClient().storage.from(VIDEO_BUCKET).createSignedUrls(paths, 3600);
    for (const item of data ?? []) if (item.path && item.signedUrl) map.set(item.path, item.signedUrl);
  } catch (err) {
    console.error("[video] signed urls:", err instanceof Error ? err.message : err);
  }
  return map;
}
