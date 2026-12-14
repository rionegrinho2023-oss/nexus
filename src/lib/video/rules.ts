/**
 * Regras puras do vídeo de IA (sem rede), usadas pelo servidor e pelos testes.
 */

export const VIDEO_DURATIONS = [5, 10] as const;
export type VideoDuration = (typeof VIDEO_DURATIONS)[number];

/** Pedido parado há mais que isto é dado como falho (e o crédito volta). */
export const VIDEO_TIMEOUT_MS = 30 * 60 * 1000;
/** Tamanho máximo do arquivo baixado do provedor. */
export const VIDEO_MAX_BYTES = 200 * 1024 * 1024;

/** Hosts da fila do fal.ai. A chave só é enviada para estes endereços. */
const FAL_QUEUE_HOSTS = new Set(["queue.fal.run", "queue.falrun.com"]);

export function isFalQueueUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && FAL_QUEUE_HOSTS.has(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

/**
 * Link https público, sem usuário/senha, sem IP direto e sem nomes de rede interna.
 * O servidor baixa o vídeo deste endereço, então isso evita apontar para a rede interna.
 */
export function isSafeHttpsUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2000) return false;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return false;
    if (url.port && url.port !== "443") return false;
    const host = url.hostname.toLowerCase();
    if (!host.includes(".") || host.startsWith("[") || /^[\d.]+$/.test(host)) return false;
    if (host === "localhost" || /\.(localhost|local|internal|lan|home|corp|intranet)$/.test(host)) return false;
    return true;
  } catch {
    return false;
  }
}

export function videoStoragePath(userId: string, id: string) {
  return `${userId}/${id}.mp4`;
}

export function isTimedOut(createdAt: string, now = Date.now()) {
  return now - new Date(createdAt).getTime() > VIDEO_TIMEOUT_MS;
}

/** Roteiro inicial sugerido para o vídeo de um produto. */
export function defaultVideoPrompt(productName?: string | null) {
  const item = productName?.trim() ? `o produto "${productName.trim()}"` : "o produto da imagem";
  return `Vídeo vertical de anúncio mostrando ${item}. Câmera girando devagar ao redor, iluminação de estúdio, fundo limpo, movimento suave e realista. Não altere o formato, as cores nem a marca do produto.`;
}

/** Mensagem amigável para os erros do banco ao iniciar. */
export function startErrorMessage(message: string | undefined) {
  const m = message ?? "";
  if (m.includes("insufficient_credits")) return "Você não tem vídeos disponíveis. Assine ou renove o plano para ganhar mais.";
  if (m.includes("too_many_pending")) return "Você já tem 3 vídeos sendo gerados. Espere um terminar.";
  if (m.includes("quota_exceeded")) return "Limite de 50 vídeos em 24 horas atingido. Tente mais tarde.";
  if (m.includes("product_not_found")) return "Produto não encontrado.";
  if (m.includes("invalid_image")) return "Use uma imagem com link https.";
  if (m.includes("invalid_prompt")) return "Descreva o vídeo com 3 a 1000 caracteres.";
  return "Não foi possível iniciar o vídeo. Tente de novo.";
}
