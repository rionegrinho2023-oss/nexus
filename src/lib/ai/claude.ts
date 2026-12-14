import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import * as z from "zod/v4";
import { aiProvider, env, integrations } from "@/lib/env.server";

/**
 * Único ponto do app que fala com a IA de texto. Roda só no servidor: chaves e o endereço
 * da Ollama nunca vão para o navegador. A resposta vem validada por um schema zod.
 * Provedores: Claude (AI_PROVIDER=anthropic) ou Ollama no servidor próprio (AI_PROVIDER=ollama).
 */

export type AiResult<T> = { ok: true; data: T } | { ok: false; error: string };

let client: Anthropic | null = null;

function getClient() {
  if (!client) {
    client = new Anthropic({ apiKey: env.AI_API_KEY, timeout: 90_000, maxRetries: 1 });
  }
  return client;
}

export function isAiConfigured() {
  return integrations.ai;
}

export async function generateStructured<S extends z.ZodType>(opts: {
  schema: S;
  system: string;
  prompt: string;
  maxTokens?: number;
}): Promise<AiResult<z.infer<S>>> {
  if (!integrations.ai || !env.AI_MODEL) {
    return { ok: false, error: "A IA ainda não foi configurada neste servidor." };
  }
  if (aiProvider() === "ollama") return generateWithOllama(opts);
  try {
    const response = await getClient().messages.parse({
      model: env.AI_MODEL,
      max_tokens: opts.maxTokens ?? 8000,
      system: opts.system,
      messages: [{ role: "user", content: opts.prompt }],
      output_config: { format: zodOutputFormat(opts.schema) },
    });
    if (response.stop_reason === "refusal") {
      return { ok: false, error: "A IA recusou esse pedido. Tente descrever de outro jeito." };
    }
    if (response.stop_reason === "max_tokens") {
      return { ok: false, error: "A resposta ficou longa demais. Peça menos itens e tente de novo." };
    }
    if (!response.parsed_output) {
      return { ok: false, error: "A IA respondeu num formato inesperado. Tente de novo." };
    }
    return { ok: true, data: response.parsed_output };
  } catch (error) {
    return { ok: false, error: describeError(error) };
  }
}

function describeError(error: unknown) {
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
    console.error("[ia] chave recusada pelo provedor");
    return "A chave da IA foi recusada. O administrador precisa conferir a configuração.";
  }
  if (error instanceof Anthropic.NotFoundError || error instanceof Anthropic.BadRequestError) {
    console.error("[ia] pedido inválido:", error.status, error.message);
    return "A IA não aceitou o pedido. O administrador precisa conferir o modelo configurado.";
  }
  if (error instanceof Anthropic.RateLimitError) {
    return "A IA está com muitos pedidos agora. Espere um minuto e tente de novo.";
  }
  if (error instanceof Anthropic.APIConnectionTimeoutError || error instanceof Anthropic.APIConnectionError) {
    return "Não foi possível falar com a IA agora. Tente de novo em instantes.";
  }
  if (error instanceof Anthropic.APIError) {
    console.error("[ia] erro do provedor:", error.status);
    return "A IA teve um problema temporário. Tente de novo em instantes.";
  }
  console.error("[ia] erro inesperado:", error);
  return "Não foi possível gerar agora. Tente de novo.";
}

/** Ollama: POST /api/chat com o schema JSON em "format"; a saída é validada de novo pelo zod. */
async function generateWithOllama<S extends z.ZodType>(opts: {
  schema: S;
  system: string;
  prompt: string;
  maxTokens?: number;
}): Promise<AiResult<z.infer<S>>> {
  const url = new URL("/api/chat", env.OLLAMA_URL);
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(env.OLLAMA_API_KEY ? { Authorization: `Bearer ${env.OLLAMA_API_KEY}` } : {}),
      },
      body: JSON.stringify({
        model: env.AI_MODEL,
        stream: false,
        format: z.toJSONSchema(opts.schema),
        options: { num_predict: opts.maxTokens ?? 8000, temperature: 0.7 },
        messages: [
          { role: "system", content: `${opts.system}\n\nResponda somente com JSON válido no formato pedido, em português do Brasil.` },
          { role: "user", content: opts.prompt },
        ],
      }),
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(180_000),
    });
  } catch (error) {
    console.error("[ia] ollama inacessível:", error instanceof Error ? error.name : error);
    return { ok: false, error: "Não foi possível falar com a IA agora. Tente de novo em instantes." };
  }
  if (res.status === 401 || res.status === 403) {
    console.error("[ia] ollama recusou o token");
    return { ok: false, error: "A chave da IA foi recusada. O administrador precisa conferir a configuração." };
  }
  if (res.status === 404) {
    console.error("[ia] ollama: modelo não encontrado");
    return { ok: false, error: "A IA não aceitou o pedido. O administrador precisa conferir o modelo configurado." };
  }
  if (res.status === 402) {
    // Ollama Cloud: sem crédito, limite do plano esgotado ou modelo que exige plano pago.
    console.error("[ia] ollama 402: sem crédito ou plano");
    return { ok: false, error: "A IA está sem crédito no provedor (Ollama). O administrador precisa conferir o plano ou o modelo configurado." };
  }
  if (res.status === 429) {
    console.error("[ia] ollama 429: limite de uso");
    return { ok: false, error: "A IA atingiu o limite de uso do provedor agora. Espere alguns minutos e tente de novo." };
  }
  if (!res.ok) {
    console.error("[ia] ollama erro:", res.status);
    return { ok: false, error: "A IA teve um problema temporário. Tente de novo em instantes." };
  }
  const body = (await res.json().catch(() => null)) as { message?: { content?: string }; done_reason?: string } | null;
  if (body?.done_reason === "length") {
    return { ok: false, error: "A resposta ficou longa demais. Peça menos itens e tente de novo." };
  }
  return parseOllamaContent(opts.schema, body?.message?.content);
}

/** Converte o texto da Ollama em dados validados. Exportado para teste. */
export function parseOllamaContent<S extends z.ZodType>(schema: S, content: unknown): AiResult<z.infer<S>> {
  if (typeof content !== "string" || !content.trim()) {
    return { ok: false, error: "A IA respondeu num formato inesperado. Tente de novo." };
  }
  let json: unknown;
  try {
    json = JSON.parse(content);
  } catch {
    return { ok: false, error: "A IA respondeu num formato inesperado. Tente de novo." };
  }
  const parsed = schema.safeParse(json);
  if (!parsed.success) return { ok: false, error: "A IA respondeu num formato inesperado. Tente de novo." };
  return { ok: true, data: parsed.data };
}
