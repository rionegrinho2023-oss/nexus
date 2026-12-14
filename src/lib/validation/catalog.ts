import { z } from "zod";
import { parseBRLToCents } from "@/lib/money";
import { SLUG_RE, slugify } from "@/lib/slug";

/** URL https opcional ("" vira null). Bloqueia http, javascript:, data: etc. */
const httpsUrl = (label: string) =>
  z
    .string()
    .trim()
    .max(2048, `${label}: link muito longo.`)
    .transform((v) => v || null)
    .refine((v) => v === null || isHttpsUrl(v), `${label}: use um link que comece com https://`);

export function isHttpsUrl(v: string) {
  try {
    const u = new URL(v);
    return u.protocol === "https:" && Boolean(u.hostname) && !u.username && !u.password;
  } catch {
    return false;
  }
}

const money = (label: string) =>
  z
    .string({ error: `Informe ${label}.` })
    .transform((v, ctx) => {
      if (!v.trim()) return null; // em branco = não informado (nunca vira R$ 0,00)
      const cents = parseBRLToCents(v);
      if (cents === null) {
        ctx.addIssue({ code: "custom", message: `Valor inválido para ${label}. Ex.: 129,90` });
        return z.NEVER;
      }
      return cents;
    });

export const PLATFORMS = ["Hotmart", "Kiwify", "Eduzz", "Monetizze", "Braip", "Amazon", "Shopee", "Mercado Livre", "Magalu", "AliExpress", "TikTok Shop", "Outra"] as const;
export const PRODUCT_TYPES = { physical: "Físico", digital: "Digital" } as const;

const checkbox = z.preprocess((v) => v === "on" || v === "true", z.boolean());

export const productSchema = z
  .object({
    name: z.string().trim().min(2, "Informe o nome.").max(160, "Nome muito longo."),
    slug: z.string().trim().max(80, "Endereço muito longo.").optional().default(""),
    categoryId: z.union([z.uuid(), z.literal("")]).transform((v) => v || null),
    description: z.string().trim().max(5000, "Descrição muito longa.").optional().default(""),
    imageUrl: httpsUrl("Imagem"),
    affiliateProgramUrl: httpsUrl("Programa de afiliados"),
    price: money("o preço").optional().transform((v) => v ?? null),
    commission: money("a comissão").optional().transform((v) => v ?? null),
    platform: z.enum(PLATFORMS, { error: "Escolha a plataforma." }),
    productType: z.enum(["physical", "digital"], { error: "Escolha o tipo." }),
    isPublished: checkbox,
    isDemo: checkbox,
  })
  .transform((d) => ({ ...d, slug: slugify(d.slug || d.name) }))
  .refine((d) => SLUG_RE.test(d.slug), { path: ["slug"], message: "Endereço inválido. Use letras, números e hífen." })
  .refine((d) => d.price === null || d.commission === null || d.commission <= d.price, { path: ["commission"], message: "A comissão não pode ser maior que o preço." })
  .refine((d) => !d.isPublished || (d.price !== null && d.commission !== null) || Boolean(d.affiliateProgramUrl), {
    path: ["price"],
    message: "Para publicar, preencha o preço e a comissão (ou o link do produto, para produto do TikTok Shop).",
  });

export const categorySchema = z
  .object({
    name: z.string().trim().min(2, "Informe o nome.").max(80, "Nome muito longo."),
    slug: z.string().trim().max(80).optional().default(""),
    sortOrder: z.coerce.number().int("Use um número inteiro.").min(0).max(9999).default(0),
  })
  .transform((d) => ({ ...d, slug: slugify(d.slug || d.name) }))
  .refine((d) => SLUG_RE.test(d.slug), { path: ["slug"], message: "Endereço inválido." });

export const videoSchema = z.object({
  title: z.string().trim().min(2, "Informe o título.").max(160, "Título muito longo."),
  description: z.string().trim().max(2000).optional().default(""),
  videoUrl: httpsUrl("Vídeo").refine((v) => v !== null, "Vídeo: informe o link (https://)."),
  thumbnailUrl: httpsUrl("Capa"),
  durationSeconds: z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (!v) return null;
      const m = /^(?:(\d{1,2}):)?(\d{1,3})$/.exec(v);
      if (!m) {
        ctx.addIssue({ code: "custom", message: "Duração: use segundos (45) ou minutos:segundos (1:30)." });
        return z.NEVER;
      }
      return Number(m[1] ?? 0) * 60 + Number(m[2]);
    }),
  format: z.enum(["vertical", "horizontal", "quadrado"]).optional().catch(undefined),
  style: z.string().trim().max(40).optional().default(""),
  isDownloadable: checkbox,
});

export const materialSchema = z.object({
  title: z.string().trim().min(2, "Informe o título.").max(160, "Título muito longo."),
  kind: z.enum(["imagem", "texto", "pdf", "outro"], { error: "Escolha o tipo." }),
  fileUrl: httpsUrl("Arquivo").refine((v) => v !== null, "Arquivo: informe o link (https://)."),
  isDownloadable: checkbox,
});

export const affiliateLinkSchema = z.object({
  url: z
    .string({ error: "Cole o seu link de afiliado." })
    .trim()
    .min(1, "Cole o seu link de afiliado.")
    .max(2048, "Link muito longo.")
    .refine(isHttpsUrl, "Use um link que comece com https://"),
});

/** Filtros do marketplace, vindos da URL. Valores inválidos viram padrão. */
export const SORTS = {
  populares: "Mais populares",
  comissao: "Maior comissão",
  "menor-preco": "Menor preço",
  "maior-preco": "Maior preço",
  recentes: "Mais recentes",
} as const;

export const marketplaceFiltersSchema = z.object({
  q: z.string().trim().max(80).optional().catch(undefined),
  categoria: z.string().regex(SLUG_RE).max(80).optional().catch(undefined),
  tipo: z.enum(["physical", "digital"]).optional().catch(undefined),
  plataforma: z.enum(PLATFORMS).optional().catch(undefined),
  ordenar: z.enum(Object.keys(SORTS) as [keyof typeof SORTS, ...(keyof typeof SORTS)[]]).catch("populares").default("populares"),
  pagina: z.coerce.number().int().min(1).max(1000).catch(1).default(1),
});

export type MarketplaceFilters = z.infer<typeof marketplaceFiltersSchema>;

/** Pega o primeiro valor de cada parâmetro da URL. */
export function firstParams(params: Record<string, string | string[] | undefined>) {
  return Object.fromEntries(Object.entries(params).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v || undefined]));
}

/** Escapa curingas do LIKE para a busca tratar o texto do usuário como texto. */
export function escapeLike(q: string) {
  return q.replace(/[\\%_*]/g, (c) => (c === "*" ? "" : `\\${c}`));
}

export const VIRAL_ORDERS = {
  cliques: "Mais clicados (30 dias)",
  recentes: "Mais recentes",
  faturamento: "Maior faturamento",
  vendas: "Mais vendas",
  views: "Mais views",
  likes: "Mais likes",
} as const;
export type ViralOrder = keyof typeof VIRAL_ORDERS;

/** Período da vitrine: quando o vídeo entrou na vitrine. */
export const VIRAL_PERIODS = { "7": "Últimos 7 dias", "30": "Últimos 30 dias", "90": "Últimos 90 dias" } as const;
export type ViralPeriod = keyof typeof VIRAL_PERIODS;

/**
 * Texto da busca da vitrine, pronto para um filtro "or" do PostgREST.
 * Tira o que tem sentido especial lá (vírgula, parênteses, aspas, curingas, barra) e espaços repetidos.
 */
export function viralSearchTerm(q: string) {
  return q.replace(/[,()"'\\%_*:]/g, " ").replace(/\s+/g, " ").trim();
}

/** Vídeo da vitrine viral (admin). O link do TikTok é conferido em parseTikTokUrl na ação. */
export const viralVideoSchema = z.object({
  tiktokUrl: z.string().trim().min(1, "Cole o link do vídeo no TikTok.").max(500, "Link muito longo."),
  title: z.string().trim().min(2, "Informe um título.").max(160, "Título muito longo."),
  notes: z.string().trim().max(600, "Texto muito longo.").optional().default(""),
  productId: z.union([z.uuid(), z.literal("")]).transform((v) => v || null),
  categoryId: z.union([z.uuid(), z.literal("")]).transform((v) => v || null),
  shopUrl: httpsUrl("Link da loja"),
  isPublished: checkbox,
});
