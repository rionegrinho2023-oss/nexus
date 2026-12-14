/** Tamanho máximo do JSON de importação (texto ou arquivo). */
export const MAX_IMPORT_JSON_BYTES = 200_000;
/** Itens por arquivo. A tela manda em lotes de MAX_BULK_LINKS, um depois do outro. */
export const MAX_IMPORT_JSON_ITEMS = 300;

export type JsonImportRow = { video: string; product: string; name: string; price: string };

const VIDEO_KEYS = ["video", "link", "url", "video_url", "videoUrl", "link_video", "tiktok"];
const PRODUCT_KEYS = ["produto", "product", "link_produto", "product_url", "productUrl", "shop", "shop_url", "shopUrl", "loja"];
const NAME_KEYS = ["nome", "name", "nome_produto", "product_name", "productName"];
const PRICE_KEYS = ["preco", "preço", "price", "valor"];
const LIST_KEYS = ["videos", "vídeos", "links", "items", "itens", "data"];

function pick(obj: Record<string, unknown>, keys: string[]): string {
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === "string" && v.trim()) return v.trim();
    if (typeof v === "number" && Number.isFinite(v)) return String(v);
  }
  return "";
}

/**
 * Lê o JSON da importação da vitrine. Aceita, de forma flexível:
 * - uma lista de links: ["https://...", "https://..."];
 * - uma lista de objetos: [{ "video": "...", "produto": "...", "nome": "...", "preco": "49,90" }];
 * - um objeto com a lista dentro ("videos", "links", "items" ou "data").
 * Valor vazio ou null (ex.: "shop": null) conta como "sem produto".
 * Só lê o texto: quem confere se o link é do TikTok é a ação, como nas outras formas de importar.
 */
export function parseImportJson(text: string, maxItems: number = MAX_IMPORT_JSON_ITEMS): { rows: JsonImportRow[]; skipped: string[] } | { error: string } {
  if (new TextEncoder().encode(text).length > MAX_IMPORT_JSON_BYTES) return { error: `Arquivo muito grande (máx. ${MAX_IMPORT_JSON_BYTES / 1000} KB).` };
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^﻿/, ""));
  } catch {
    return { error: "Não consegui ler o JSON. Confira se ele está bem formado (vírgulas, aspas, colchetes)." };
  }
  if (data && typeof data === "object" && !Array.isArray(data)) {
    const obj = data as Record<string, unknown>;
    const key = LIST_KEYS.find((k) => Array.isArray(obj[k]));
    data = key ? obj[key] : [obj];
  }
  if (!Array.isArray(data)) return { error: "O JSON precisa ser uma lista de links ou de vídeos." };
  if (!data.length) return { error: "A lista do JSON está vazia." };
  if (data.length > maxItems) return { error: `Mande até ${maxItems} vídeos por vez (o JSON tem ${data.length}).` };

  const rows: JsonImportRow[] = [];
  const skipped: string[] = [];
  data.forEach((item, i) => {
    if (typeof item === "string") {
      if (item.trim()) rows.push({ video: item.trim(), product: "", name: "", price: "" });
      else skipped.push(`Item ${i + 1}: vazio.`);
      return;
    }
    if (!item || typeof item !== "object" || Array.isArray(item)) return skipped.push(`Item ${i + 1}: formato não reconhecido.`);
    const obj = item as Record<string, unknown>;
    const video = pick(obj, VIDEO_KEYS);
    if (!video) return skipped.push(`Item ${i + 1}: falta o link do vídeo.`);
    rows.push({ video, product: pick(obj, PRODUCT_KEYS), name: pick(obj, NAME_KEYS), price: pick(obj, PRICE_KEYS) });
  });
  return { rows, skipped };
}
