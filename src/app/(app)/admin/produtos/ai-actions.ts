"use server";

import { requireAdmin } from "@/lib/auth/dal";
import { generateStructured, isAiConfigured } from "@/lib/ai/claude";
import { productCopyOutputSchema, productCopyPrompt } from "@/lib/ai/prompts";
import { takeAiQuota } from "@/lib/ai/quota";
import { productCopySchema } from "@/lib/validation/ai";

export type ProductCopyResult = { error?: string; name?: string; description?: string };

/** Sugere nome e descrição do produto. Só preenche o formulário: nada é salvo até o admin clicar em Salvar. */
export async function generateProductCopyAction(input: Record<string, unknown>): Promise<ProductCopyResult> {
  await requireAdmin();
  if (!isAiConfigured()) return { error: "A IA ainda não foi configurada neste servidor." };
  const parsed = productCopySchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Dados inválidos." };

  const quota = await takeAiQuota("produto");
  if (!quota.ok) return { error: quota.error };

  const { system, prompt } = productCopyPrompt(parsed.data);
  const result = await generateStructured({ schema: productCopyOutputSchema, system, prompt, maxTokens: 4000 });
  if (!result.ok) return { error: result.error };
  return { name: result.data.nome.trim().slice(0, 160), description: result.data.descricao.trim().slice(0, 5000) };
}
