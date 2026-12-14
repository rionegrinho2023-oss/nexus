import "server-only";
import { env, integrations } from "@/lib/env.server";
import { isFalQueueUrl, isSafeHttpsUrl, VIDEO_MAX_BYTES } from "./rules";

/**
 * Cliente do provedor de vídeo (fal.ai, fila REST). Só roda no servidor:
 * a chave (VIDEO_API_KEY) nunca vai para o navegador.
 * Modelo em VIDEO_MODEL, por exemplo fal-ai/kling-video/v3/turbo/pro/image-to-video.
 */

export function isVideoConfigured() {
  return integrations.video;
}

function authHeaders() {
  return { Authorization: `Key ${env.VIDEO_API_KEY}`, "Content-Type": "application/json" };
}

export type SubmitResult =
  | { ok: true; requestId: string; statusUrl: string; responseUrl: string }
  | { ok: false; error: string };

export async function submitVideo(input: { imageUrl: string; prompt: string; duration: number }): Promise<SubmitResult> {
  if (!integrations.video || !env.VIDEO_MODEL) return { ok: false, error: "O vídeo de IA ainda não foi configurado." };
  try {
    const res = await fetch(`https://queue.fal.run/${env.VIDEO_MODEL}`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ image_url: input.imageUrl, prompt: input.prompt, duration: String(input.duration) }),
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
    if (res.status === 401 || res.status === 403) {
      console.error("[video] chave recusada pelo provedor");
      return { ok: false, error: "O serviço de vídeo recusou a chave. O administrador precisa conferir a configuração." };
    }
    if (!res.ok) {
      console.error("[video] envio recusado:", res.status);
      return { ok: false, error: res.status === 422 ? "O serviço de vídeo não aceitou a imagem ou o texto." : "O serviço de vídeo está indisponível agora." };
    }
    const body = (await res.json()) as { request_id?: unknown; status_url?: unknown; response_url?: unknown };
    if (typeof body.request_id !== "string" || !isFalQueueUrl(body.status_url) || !isFalQueueUrl(body.response_url)) {
      console.error("[video] resposta inesperada do provedor");
      return { ok: false, error: "O serviço de vídeo respondeu num formato inesperado." };
    }
    return { ok: true, requestId: body.request_id, statusUrl: body.status_url, responseUrl: body.response_url };
  } catch (error) {
    console.error("[video] falha de rede:", error instanceof Error ? error.name : error);
    return { ok: false, error: "Não foi possível falar com o serviço de vídeo." };
  }
}

export type PollResult = { state: "pending" } | { state: "done"; videoUrl: string } | { state: "failed"; error: string };

/** Consulta o pedido. Só chama endereços da fila do fal.ai. */
export async function pollVideo(statusUrl: string, responseUrl: string): Promise<PollResult> {
  if (!isFalQueueUrl(statusUrl) || !isFalQueueUrl(responseUrl)) return { state: "failed", error: "Pedido inválido." };
  try {
    const status = await fetch(statusUrl, { headers: authHeaders(), redirect: "error", cache: "no-store", signal: AbortSignal.timeout(15_000) });
    if (status.status === 202) return { state: "pending" };
    const sBody = (await status.json().catch(() => null)) as { status?: string } | null;
    if (sBody?.status === "NOT_FOUND" || status.status === 404) return { state: "failed", error: "O serviço de vídeo não encontrou o pedido." };
    if (!status.ok || sBody?.status !== "COMPLETED") return { state: "pending" };

    const result = await fetch(responseUrl, { headers: authHeaders(), redirect: "error", cache: "no-store", signal: AbortSignal.timeout(15_000) });
    const rBody = (await result.json().catch(() => null)) as { video?: { url?: unknown } } | null;
    if (!result.ok || !isSafeHttpsUrl(rBody?.video?.url)) {
      console.error("[video] geração falhou no provedor:", result.status);
      return { state: "failed", error: "O serviço de vídeo não conseguiu gerar este vídeo." };
    }
    return { state: "done", videoUrl: rBody.video.url };
  } catch (error) {
    console.error("[video] falha ao consultar:", error instanceof Error ? error.name : error);
    return { state: "pending" };
  }
}

/** Baixa o MP4 gerado (até 200 MB) para guardar no Storage do NEXUS. */
export async function downloadVideo(url: string): Promise<Uint8Array | null> {
  try {
    // Segue no máximo 3 redirecionamentos, conferindo cada endereço (nada de rede interna).
    let current = url;
    let res: Response | null = null;
    for (let hop = 0; hop < 4; hop++) {
      if (!isSafeHttpsUrl(current)) return null;
      res = await fetch(current, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(120_000) });
      const next = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
      if (!next) break;
      current = new URL(next, current).toString();
      res = null;
    }
    if (!res || !res.ok || !res.body) return null;
    const type = res.headers.get("content-type") ?? "";
    if (type && !type.startsWith("video/") && type !== "application/octet-stream") return null;
    const declared = Number(res.headers.get("content-length") ?? 0);
    if (declared > VIDEO_MAX_BYTES) return null;

    const chunks: Uint8Array[] = [];
    let total = 0;
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > VIDEO_MAX_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    const out = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      out.set(c, offset);
      offset += c.byteLength;
    }
    return out;
  } catch {
    return null;
  }
}
