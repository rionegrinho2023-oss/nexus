import { z } from "zod";
import { parseBRLToCents } from "@/lib/money";

/** Quantos roteiros o multiplicador gera por vez (1 crédito cada). */
export const SCRIPT_COUNTS = [1, 3, 5] as const;

export const viralScriptsSchema = z
  .object({
    videoId: z.uuid({ error: "Vídeo inválido." }),
    count: z.coerce.number().refine((n) => (SCRIPT_COUNTS as readonly number[]).includes(n), "Escolha 1, 3 ou 5 roteiros."),
    productMode: z.enum(["video", "catalogo", "proprio"], { error: "Escolha o produto." }),
    productId: z.union([z.uuid(), z.literal("")]).transform((v) => v || null),
    customName: z.string().trim().max(160, "Nome muito longo.").optional().default(""),
    customDescription: z.string().trim().max(1500, "Descrição muito longa (máx. 1500).").optional().default(""),
  })
  .superRefine((d, ctx) => {
    if (d.productMode === "catalogo" && !d.productId) {
      ctx.addIssue({ code: "custom", path: ["productId"], message: "Escolha um produto do catálogo." });
    }
    if (d.productMode === "proprio" && d.customName.length < 2) {
      ctx.addIssue({ code: "custom", path: ["customName"], message: "Informe o nome do seu produto." });
    }
  });
export type ViralScriptsInput = z.infer<typeof viralScriptsSchema>;

/** Número inteiro opcional, aceitando "2.600" ou "2600". "" vira null. */
const count = (label: string) =>
  z
    .string()
    .trim()
    .max(20, `${label}: número muito longo.`)
    .transform((v, ctx) => {
      if (!v) return null;
      const clean = v.replace(/\./g, "").replace(/\s/g, "");
      if (!/^\d{1,15}$/.test(clean)) {
        ctx.addIssue({ code: "custom", message: `${label}: use só números inteiros. Ex.: 2600` });
        return z.NEVER;
      }
      return Number(clean);
    });

const isoDate = /^\d{4}-\d{2}-\d{2}$/;

/** Métricas reais copiadas de uma fonte + transcrição (admin). */
export const viralMetricsSchema = z
  .object({
    id: z.uuid({ error: "Vídeo inválido." }),
    revenue: z
      .string()
      .trim()
      .max(30, "Valor muito longo.")
      .transform((v, ctx) => {
        if (!v) return null;
        const cents = parseBRLToCents(v);
        if (cents === null || cents < 0) {
          ctx.addIssue({ code: "custom", message: "Faturamento inválido. Ex.: 52621,00" });
          return z.NEVER;
        }
        return cents;
      }),
    sales: count("Vendas"),
    views: count("Views"),
    likes: count("Likes"),
    source: z.string().trim().max(80, "Fonte muito longa.").optional().default(""),
    collectedOn: z
      .string()
      .trim()
      .transform((v) => v || null)
      .refine((v) => v === null || (isoDate.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`))), "Data inválida."),
    transcript: z.string().trim().max(20000, "Transcrição muito longa (máx. 20 mil caracteres).").optional().default(""),
    madeWithAi: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
  })
  .superRefine((d, ctx) => {
    const any = d.revenue !== null || d.sales !== null || d.views !== null || d.likes !== null;
    if (!any) return;
    if (d.source.length < 2) ctx.addIssue({ code: "custom", path: ["source"], message: "Informe de onde vieram os números." });
    if (!d.collectedOn) ctx.addIssue({ code: "custom", path: ["collectedOn"], message: "Informe a data da coleta." });
    if (d.collectedOn && d.collectedOn > new Date().toISOString().slice(0, 10)) {
      ctx.addIssue({ code: "custom", path: ["collectedOn"], message: "A data da coleta não pode ser no futuro." });
    }
  });
export type ViralMetricsInput = z.infer<typeof viralMetricsSchema>;
