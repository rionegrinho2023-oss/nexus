"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/dal";
import { insertTrackingLink } from "@/lib/data/tracking";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/utils";
import type { FormState } from "@/lib/validation/auth";

const labelSchema = z.string().trim().max(80, "Use até 80 caracteres.");

export async function createTrackingLinkAction(productId: string, _: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!isUuid(productId)) return { error: "Produto inválido." };
  const parsed = labelSchema.safeParse(formData.get("label") ?? "");
  if (!parsed.success) return { fieldErrors: { label: [parsed.error.issues[0].message] } };

  const supabase = await createClient();
  // O destino é sempre o link de afiliado que o próprio usuário salvou (lido no servidor).
  const { data: link } = await supabase.from("affiliate_links").select("url").eq("user_id", user.id).eq("product_id", productId).maybeSingle();
  if (!link?.url) return { error: "Salve seu link de afiliado antes de criar um link rastreável." };
  if (!String(link.url).startsWith("https://")) return { error: "Seu link de afiliado precisa começar com https://." };

  const { count } = await supabase.from("tracking_links").select("id", { count: "exact", head: true }).eq("user_id", user.id);
  if ((count ?? 0) >= 500) return { error: "Você chegou ao limite de 500 links rastreáveis." };

  const created = await insertTrackingLink(supabase, { userId: user.id, productId, destination: link.url as string, label: parsed.data });
  if (!created) return { error: "Não foi possível criar o link. Tente de novo." };
  revalidatePath("/produtos/[slug]", "page");
  return { ok: true, message: "Link rastreável criado." };
}

export async function setTrackingLinkActiveAction(linkId: string, active: boolean): Promise<{ error?: string }> {
  const user = await requireUser();
  if (!isUuid(linkId)) return { error: "Link inválido." };
  const supabase = await createClient();
  const { error } = await supabase.from("tracking_links").update({ is_active: active }).eq("id", linkId).eq("user_id", user.id);
  if (error) return { error: "Não foi possível atualizar o link." };
  revalidatePath("/produtos/[slug]", "page");
  revalidatePath("/laboratorio", "layout");
  return {};
}
