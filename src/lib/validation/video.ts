import { z } from "zod";

export const videoSchema = z.object({
  productId: z.union([z.literal(""), z.uuid({ error: "Produto inválido." })]),
  imageUrl: z.union([
    z.literal(""),
    z
      .string()
      .trim()
      .max(2000, { error: "Link muito longo." })
      .regex(/^https:\/\/[^\s]+$/i, { error: "Use um link de imagem que comece com https://" }),
  ]),
  prompt: z.string().trim().min(3, { error: "Descreva o vídeo." }).max(1000, { error: "Use até 1000 caracteres." }),
  duration: z.coerce.number().refine((n) => n === 5 || n === 10, { error: "Escolha 5 ou 10 segundos." }),
});
