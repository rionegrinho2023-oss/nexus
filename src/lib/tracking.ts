/** Links rastreáveis: código curto e filtro de robôs. Sem dependências de servidor (testável). */

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
export const CODE_RE = /^[A-Za-z0-9]{10}$/;

/** Código aleatório de 10 caracteres (62^10 combinações), sem viés de módulo. */
export function generateCode(length = 10) {
  const out: string[] = [];
  const buf = new Uint8Array(32);
  while (out.length < length) {
    crypto.getRandomValues(buf);
    for (const b of buf) {
      if (b < 248 && out.length < length) out.push(ALPHABET[b % 62]); // 248 = 62 * 4
    }
  }
  return out.join("");
}

const BOT_RE =
  /bot|crawl|spider|slurp|preview|facebookexternalhit|facebot|whatsapp|telegram|discord|slack|skype|linkedin|embedly|quora|pinterest|vkshare|w3c_validator|curl|wget|python-requests|httpclient|headless|lighthouse/i;

/** Robôs e pré-visualizações de apps de mensagem não contam como clique. */
export function isLikelyBot(userAgent: string | null | undefined) {
  if (!userAgent || userAgent.length < 10) return true;
  return BOT_RE.test(userAgent);
}

export const trackingPath = (code: string) => `/r/${code}`;
