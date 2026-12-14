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

/** oEmbed oficial do TikTok para o vídeo. Null se o TikTok não devolver (privado, removido, fora do ar). */
export async function fetchTikTokOembed(videoId: string, handle: string | null, fetchImpl: Fetch = fetch): Promise<OembedVideo | null> {
  // O oEmbed aceita o link com @; sem o @ conhecido, o TikTok aceita qualquer perfil no caminho.
  const videoUrl = tiktokVideoUrl(handle ?? "tiktok", videoId);
  try {
    const res = await fetchImpl(`https://www.tiktok.com/oembed?url=${encodeURIComponent(videoUrl)}`, {
      redirect: "error",
      cache: "no-store",
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const text = await res.text();
    if (text.length > 100_000) return null;
    return parseTikTokOembed(JSON.parse(text));
  } catch {
    return null;
  }
}
