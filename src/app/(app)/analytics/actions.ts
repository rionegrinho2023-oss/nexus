"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/dal";
import { isValidSaleDate } from "@/lib/analytics";
import { parseBRLToCents } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/utils";
import { isQuotaError } from "@/lib/db-errors";
import type { FormState } from "@/lib/validation/auth";

const saleSchema = z.object({
  productId: z.string().refine(isUuid, "Escolha o produto."),
  creativeId: z.union([z.literal(""), z.string().refine(isUuid)]).optional(),
  quantity: z.coerce.number().int("Use um número inteiro.").min(1, "Mínimo 1.").max(1000, "Máximo 1000."),
  value: z.string().transform((v, ctx) => {
    const cents = parseBRLToCents(v);
    if (cents === null) {
      ctx.addIssue({ code: "custom", message: "Valor inválido. Ex.: 47,90" });
      return z.NEVER;
    }
    return cents;
  }),
  date: z.string().refine((d) => isValidSaleDate(d), "Data inválida (até 1 ano atrás)."),
});

/** Registra uma venda (conversão) que o afiliado viu no painel da plataforma dele. */
export async function recordSaleAction(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = saleSchema.safeParse({
    productId: formData.get("productId") ?? "",
    creativeId: formData.get("creativeId") ?? "",
    quantity: formData.get("quantity") ?? "1",
    value: formData.get("value") ?? "",
    date: formData.get("date") ?? "",
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const i of parsed.error.issues) (fieldErrors[String(i.path[0])] ??= []).push(i.message);
    return { fieldErrors };
  }
  const d = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("analytics_events").insert({
    user_id: user.id,
    product_id: d.productId,
    creative_asset_id: d.creativeId || null,
    event_type: "conversion",
    source: "manual",
    quantity: d.quantity,
    value_cents: d.value,
    // Meio-dia de São Paulo, para a venda cair no dia escolhido.
    occurred_at: `${d.date}T12:00:00-03:00`,
  });
  if (isQuotaError(error)) return { error: "Limite de 300 vendas registradas em 24 horas atingido." };
  if (error) return { error: "Não foi possível registrar a venda." };
  revalidatePath("/analytics");
  revalidatePath("/dashboard");
  revalidatePath("/laboratorio", "layout");
  return { ok: true, message: "Venda registrada." };
}

export async function deleteSaleAction(eventId: number): Promise<{ error?: string }> {
  const user = await requireUser();
  if (!Number.isSafeInteger(eventId) || eventId <= 0) return { error: "Registro inválido." };
  const supabase = await createClient();
  const { error } = await supabase.from("analytics_events").delete().eq("id", eventId).eq("user_id", user.id).eq("source", "manual");
  if (error) return { error: "Não foi possível apagar." };
  revalidatePath("/analytics");
  revalidatePath("/dashboard");
  revalidatePath("/laboratorio", "layout");
  return {};
}
