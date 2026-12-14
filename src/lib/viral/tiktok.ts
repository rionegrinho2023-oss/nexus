/**
 * Links do TikTok. Aceita só o link completo do vídeo (https://www.tiktok.com/@perfil/video/123...).
 * Links curtos (vm.tiktok.com) não são abertos pelo servidor: o admin abre no navegador e copia o completo.
 */
const HOSTS = new Set(["www.tiktok.com", "tiktok.com", "m.tiktok.com"]);
const PATH_RE = /^\/@([A-Za-z0-9._]{2,24})\/video\/([0-9]{8,25})\/?$/;

export type TikTokVideo = { videoId: string; handle: string; url: string };

export function parseTikTokUrl(raw: string): TikTokVideo | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443")) return null;
  if (!HOSTS.has(u.hostname.toLowerCase())) return null;
  const m = PATH_RE.exec(u.pathname);
  if (!m) return null;
  const [, handle, videoId] = m;
  return { videoId, handle, url: tiktokVideoUrl(handle, videoId) };
}

export const isShortTikTokUrl = (raw: string) => /^https:\/\/(vm|vt)\.tiktok\.com\//i.test(raw.trim());

export const tiktokVideoUrl = (handle: string, videoId: string) => `https://www.tiktok.com/@${handle}/video/${videoId}`;

/** Player oficial do TikTok (Embed Player). Só aceita o número do vídeo já validado. */
export function tiktokPlayerUrl(videoId: string) {
  if (!/^[0-9]{8,25}$/.test(videoId)) throw new Error("invalid_tiktok_id");
  return `https://www.tiktok.com/player/v1/${videoId}`;
}
