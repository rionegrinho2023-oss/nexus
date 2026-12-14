import { slugify } from "@/lib/slug";

/**
 * Links do TikTok. O link completo do vídeo (https://www.tiktok.com/@perfil/video/123...) é lido aqui.
 * Links curtos (vm/vt.tiktok.com) são seguidos no servidor por tiktok-fetch.ts, só dentro do TikTok.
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

/* ---------- Vários links de uma vez (admin) ---------- */

/** Quantos links o admin pode colar de uma vez. */
export const MAX_BULK_LINKS = 50;

/** Hosts que o servidor aceita abrir para seguir um link curto (só do TikTok). */
const FOLLOW_HOSTS = new Set(["vm.tiktok.com", "vt.tiktok.com", "www.tiktok.com", "tiktok.com", "m.tiktok.com"]);

/** Endereço https sem usuário/porta, num host do TikTok. Null se não for. */
export function safeTikTokUrl(raw: string): URL | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.username || u.password || (u.port && u.port !== "443")) return null;
  if (!FOLLOW_HOSTS.has(u.hostname.toLowerCase())) return null;
  return u;
}

/**
 * Número do vídeo (e o @, quando está no caminho) de um link completo do TikTok.
 * Aceita /@perfil/video/123..., /video/123... (sem o @) e o formato antigo /v/123....html.
 */
export function extractTikTokVideo(raw: string): { videoId: string; handle: string | null } | null {
  const full = parseTikTokUrl(raw);
  if (full) return { videoId: full.videoId, handle: full.handle };
  const u = safeTikTokUrl(raw);
  if (!u || !["www.tiktok.com", "tiktok.com", "m.tiktok.com"].includes(u.hostname.toLowerCase())) return null;
  const m = /^\/(?:v|video)\/([0-9]{8,25})(?:\.html)?\/?$/.exec(u.pathname);
  return m ? { videoId: m[1], handle: null } : null;
}

/** Separa o texto colado em links únicos (um por linha ou separados por espaço). */
export function splitLinks(text: string, unique = true): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of text.split(/[\s,;]+/)) {
    const v = part.trim();
    if (!v || (unique && seen.has(v))) continue;
    seen.add(v);
    out.push(v);
  }
  return out;
}

export type OembedVideo = { title: string; handle: string | null; thumbnailUrl: string | null };

/** Limpa a resposta do oEmbed do TikTok: só texto curto, @ válido e capa https. */
export function parseTikTokOembed(data: unknown): OembedVideo | null {
  if (!data || typeof data !== "object") return null;
  const d = data as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  const title = str(d.title)
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160)
    .trim();
  // O @ vem em author_unique_id; se faltar, sai do author_url (https://www.tiktok.com/@perfil).
  const fromUrl = /^https:\/\/(?:www\.)?tiktok\.com\/@([A-Za-z0-9._]{2,24})\/?$/.exec(str(d.author_url))?.[1] ?? "";
  const handleRaw = str(d.author_unique_id).replace(/^@/, "") || fromUrl;
  const handle = /^[A-Za-z0-9._]{2,24}$/.test(handleRaw) ? handleRaw : null;
  const thumb = str(d.thumbnail_url);
  const thumbnailUrl = /^https:\/\/[^\s"'<>]+$/.test(thumb) && thumb.length <= 2048 ? thumb : null;
  if (!title && !handle) return null;
  return { title, handle, thumbnailUrl };
}

// ---------------------------------------------------------------------------
// Produto automático a partir do vídeo: só nome e endereço, tirados da legenda.
// Preço, comissão e vendas nunca vêm daqui (o TikTok não informa no oEmbed).
// ---------------------------------------------------------------------------

/** Nome provisório do produto: a legenda sem hashtags, @ e links, até 80 caracteres. */
export function productNameFromCaption(caption: string, handle: string | null): string {
  const clean = caption
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/[#@][\p{L}\p{N}_.]+/gu, " ")
    .replace(/[\p{Cc}\p{Cf}]/gu, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s\-–—|:,.!?]+|[\s\-–—|:,]+$/g, "")
    .trim();
  let name = clean;
  if (name.length > 80) {
    const cut = name.slice(0, 80);
    const space = cut.lastIndexOf(" ");
    name = (space > 40 ? cut.slice(0, space) : cut).replace(/[\s\-–—|:,.]+$/, "");
  }
  if (name.length >= 3) return name;
  return handle ? `Produto do vídeo de @${handle}` : "Produto do TikTok";
}

/** Endereço do produto: nome em slug + final do número do vídeo (não repete entre vídeos). */
export function productSlug(name: string, videoId: string, extra = ""): string {
  const base = slugify(name, 60) || "produto-tiktok";
  return [base, videoId.slice(-8), extra].filter(Boolean).join("-");
}

// ---------------------------------------------------------------------------
// Importação em pares: link do vídeo e, na linha de baixo, link do produto no TikTok Shop.
// ---------------------------------------------------------------------------

/** Link do produto: https, só domínios do TikTok (tiktok.com e subdomínios), sem usuário, senha ou porta. */
export function safeTikTokProductUrl(raw: string): string | null {
  const v = raw.trim();
  if (!v || v.length > 2048) return null;
  let u: URL;
  try {
    u = new URL(v);
  } catch {
    return null;
  }
  if (u.protocol !== "https:" || u.username || u.password || u.port) return null;
  const host = u.hostname.toLowerCase();
  if (host !== "tiktok.com" && !host.endsWith(".tiktok.com")) return null;
  return u.toString();
}

export type LinkPair = { video: string; product: string | null };

/**
 * Junta os links na ordem em que foram colados: cada link de vídeo abre um par e o link
 * seguinte que não é vídeo vira o produto dele. isVideo diz se o link é de vídeo.
 * Devolve os pares e os links que não servem para nada.
 */
export function pairLinks(links: string[], isVideo: (link: string) => boolean): { pairs: LinkPair[]; invalid: string[] } {
  const pairs: LinkPair[] = [];
  const invalid: string[] = [];
  for (const link of links) {
    if (isVideo(link)) {
      pairs.push({ video: link, product: null });
      continue;
    }
    const last = pairs.at(-1);
    const product = safeTikTokProductUrl(link);
    if (last && !last.product && product) last.product = product;
    else invalid.push(link);
  }
  return { pairs, invalid };
}
