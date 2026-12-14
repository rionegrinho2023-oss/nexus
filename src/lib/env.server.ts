import "server-only";
import { z } from "zod";

/**
 * Variáveis de ambiente do SERVIDOR. Nunca importe este arquivo em componentes
 * client. Chaves secretas (Supabase service role, Stripe, IA) só existem aqui.
 * Todas são opcionais na Fase 1; cada fase passa a exigir as suas.
 */
const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  NEXT_PUBLIC_SITE_URL: z.string().url().optional(),
  // Fase 2 — Supabase
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1).optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  // Fase 4 — IA
  // Provedores: "anthropic" (Claude, pago por uso) ou "ollama" (servidor próprio). Vazio = anthropic.
  AI_PROVIDER: z.string().trim().toLowerCase().optional(),
  AI_API_KEY: z.string().min(1).optional(),
  AI_MODEL: z.string().min(1).optional(),
  // Ollama: endereço do servidor (ex.: http://10.0.0.5:11434) e token opcional do proxy na frente dela.
  OLLAMA_URL: z.string().url().regex(/^https?:\/\//).optional(),
  OLLAMA_API_KEY: z.string().min(1).optional(),
  // Vídeo de IA (fal.ai): chave, modelo (ex.: fal-ai/kling-video/v3/turbo/pro/image-to-video).
  VIDEO_PROVIDER: z.string().trim().toLowerCase().optional(),
  VIDEO_API_KEY: z.string().min(1).optional(),
  VIDEO_MODEL: z.string().regex(/^[a-z0-9._-]+(\/[a-z0-9._-]+)+$/i).optional(),
  // Fase 5 — Pagamentos
  STRIPE_SECRET_KEY: z.string().min(1).optional(),
  STRIPE_WEBHOOK_SECRET: z.string().min(1).optional(),
  // IDs dos preços mensais criados no painel do Stripe (price_...).
  STRIPE_PRICE_PRO: z.string().regex(/^price_[A-Za-z0-9]+$/).optional(),
  STRIPE_PRICE_PLUS: z.string().regex(/^price_[A-Za-z0-9]+$/).optional(),
  // Vitrine viral: serviço pago de dados do TikTok Shop (ainda nenhum ligado). Ver src/lib/viral/metrics-provider.ts.
  VIRAL_METRICS_PROVIDER: z.string().trim().toLowerCase().optional(),
});

export const env = schema.parse(process.env);

/** Provedor de texto escolhido em AI_PROVIDER (vazio = anthropic). Valor desconhecido = IA desligada. */
export function aiProvider() {
  return env.AI_PROVIDER || "anthropic";
}

/** Indica quais integrações estão configuradas (sem expor valores). */
export const integrations = {
  supabase: Boolean(env.NEXT_PUBLIC_SUPABASE_URL && env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  ai:
    aiProvider() === "anthropic"
      ? Boolean(env.AI_API_KEY && env.AI_MODEL)
      : aiProvider() === "ollama" && Boolean(env.OLLAMA_URL && env.AI_MODEL),
  // Vídeo precisa da chave de serviço para salvar o arquivo e devolver créditos de falhas.
  video: Boolean(
    (env.VIDEO_PROVIDER || "fal") === "fal" &&
      env.VIDEO_API_KEY &&
      env.VIDEO_MODEL &&
      env.SUPABASE_SERVICE_ROLE_KEY &&
      env.NEXT_PUBLIC_SUPABASE_URL,
  ),
  payments: Boolean(
    env.STRIPE_SECRET_KEY &&
      env.STRIPE_WEBHOOK_SECRET &&
      env.STRIPE_PRICE_PRO &&
      env.STRIPE_PRICE_PLUS &&
      env.SUPABASE_SERVICE_ROLE_KEY &&
      env.NEXT_PUBLIC_SITE_URL,
  ),
};
