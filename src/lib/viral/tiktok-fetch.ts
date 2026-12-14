import "server-only";
import { extractTikTokVideo, parseTikTokOembed, safeTikTokUrl, tiktokVideoUrl, type OembedVideo } from "./tiktok";

/**
 * Chamadas do servidor ao TikTok: seguir link curto (vm/vt.tiktok.com) e ler o oEmbed oficial.
 * Só abre endereços https do próprio TikTok, com tempo limite e sem seguir redirecionamento
 * para outro site.
 */

type Fetch = typeof fetch;
const TIMEOUT_MS = 8_000;
const MAX_HOPS = 4;

export type ResolvedTikTok = { videoId: string; handle: string | null };

/** Link do TikTok (completo ou curto) -> número do vídeo. Null se não for vídeo do TikTok. */
export async function resolveTikTokLink(raw: string, fetchImpl: Fetch = fetch): Promise<ResolvedTikTok | null> {
  const direct = extractTikTokVideo(raw);
  if (direct) return direct;
  let current = safeTikTokUrl(raw);
  if (!current || !["vm.tiktok.com", "vt.tiktok.com"].includes(current.hostname.toLowerCase())) return null;

  for (let hop = 0; hop < MAX_HOPS; hop++) {
    let res: Response;
    try {
      res = await fetchImpl(current.toString(), {
        method: "GET",
        redirect: "manual",
        cache: "no-store",
        headers: { "user-agent": "Mozilla/5.0 (compatible; NexusBot/1.0)" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      return null;
    }
    const location = res.headers.get("location");
    if (res.status < 300 || res.status >= 400 || !location) return null;
    const next = safeTikTokUrl(new URL(location, current).toString());
    if (!next) return null;
    const found = extractTikTokVideo(next.toString());
    if (found) return found;
    current = next;
  }
  return null;
}

/** Por que o oEmbed não devolveu: código HTTP do TikTok, "network" (sem resposta) ou "invalid" (resposta sem os dados). */
export type OembedFailure = number | "network" | "invalid";
export type OembedResult = { meta: OembedVideo; reason?: undefined } | { meta: null; reason: OembedFailure };

/** O TikTok bloqueou ou limitou o servidor (não adianta tentar outro formato de link agora). */
export const isBlockedReason = (r: OembedFailure) => r === "network" || (typeof r === "number" && (r === 403 || r === 429 || r >= 500 || (r >= 300 && r < 400)));

/**
 * oEmbed oficial do TikTok para o vídeo, com o motivo quando falha.
 * Com o @ conhecido, usa o link canônico. Sem o @ (link /video/123...), tenta o link do jeito que veio
 * e depois o canônico com um @ qualquer, que o TikTok costuma aceitar porque o vídeo é achado pelo número.
 */
export async function fetchTikTokOembedResult(videoId: string, handle: string | null, fetchImpl: Fetch = fetch): Promise<OembedResult> {
  const candidates = handle ? [tiktokVideoUrl(handle, videoId)] : [`https://www.tiktok.com/video/${videoId}`, tiktokVideoUrl("tiktok", videoId)];
  let reason: OembedFailure = "network";
  for (const videoUrl of candidates) {
    try {
      const res = await fetchImpl(`https://www.tiktok.com/oembed?url=${encodeURIComponent(videoUrl)}`, {
        redirect: "manual",
        cache: "no-store",
        headers: { accept: "application/json", "user-agent": "Mozilla/5.0 (compatible; NexusBot/1.0)" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) {
        reason = res.status || "network";
        if (isBlockedReason(reason)) break;
        continue;
      }
      const text = await res.text();
      const meta = text.length > 100_000 ? null : parseTikTokOembed(JSON.parse(text));
      if (meta) return { meta };
      reason = "invalid";
    } catch {
      reason = "network";
      break;
    }
  }
  return { meta: null, reason };
}

/** oEmbed oficial do TikTok para o vídeo. Null se o TikTok não devolver (privado, removido, fora do ar). */
export async function fetchTikTokOembed(videoId: string, handle: string | null, fetchImpl: Fetch = fetch): Promise<OembedVideo | null> {
  return (await fetchTikTokOembedResult(videoId, handle, fetchImpl)).meta;
}
