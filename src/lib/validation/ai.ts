import { z } from "zod";
import { CHANNELS, DURATIONS, GOALS, STUDIO_KINDS, TONES, type Goal, type StudioKind, type Tone } from "@/config/ai";

const optionalUuid = z.union([z.uuid(), z.literal("")]).transform((v) => v || null);
const text = (max: number, msg: string) => z.string().trim().max(max, msg).optional().default("");

export const studioSchema = z
  .object({
    kind: z.enum(Object.keys(STUDIO_KINDS) as [StudioKind, ...StudioKind[]], { error: "Escolha o tipo de texto." }),
    productId: optionalUuid,
    about: text(1500, "Descrição muito longa (máx. 1500)."),
    audience: text(300, "Público muito longo (máx. 300)."),
    tone: z.enum(Object.keys(TONES) as [Tone, ...Tone[]], { error: "Escolha o tom." }),
    variations: z.coerce.number().int().min(1, "Mínimo 1.").max(5, "Máximo 5."),
  })
  .refine((d) => d.productId || d.about.length >= 10, {
    path: ["about"],
    message: "Escolha um produto ou descreva o que quer divulgar (mín. 10 letras).",
  });
export type StudioInput = z.infer<typeof studioSchema>;

export const autopilotSchema = z.object({
  productId: z.uuid({ error: "Escolha um produto." }),
  goal: z.enum(Object.keys(GOALS) as [Goal, ...Goal[]], { error: "Escolha o objetivo." }),
  channels: z
    .array(z.enum(CHANNELS, { error: "Canal inválido." }))
    .min(1, "Escolha pelo menos um canal.")
    .max(CHANNELS.length),
  days: z.coerce.number().refine((n) => (DURATIONS as readonly number[]).includes(n), "Duração inválida."),
  audience: text(300, "Público muito longo (máx. 300)."),
  notes: text(800, "Observações muito longas (máx. 800)."),
});
export type AutopilotInput = z.infer<typeof autopilotSchema>;

export const productCopySchema = z.object({
  name: z.string().trim().min(2, "Preencha o nome antes de usar a IA.").max(160),
  platform: text(40, ""),
  productType: text(20, ""),
  price: text(20, ""),
  notes: text(5000, "Descrição muito longa."),
});

export const campaignStatusSchema = z.enum(["draft", "active", "archived"]);
