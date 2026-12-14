"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/utils";
import { affiliateLinkSchema } from "@/lib/validation/catalog";
import { toFieldErrors, type FormState } from "@/lib/validation/auth";

export async function toggleFavoriteAction(productId: string, favorite: boolean): Promise<{ error?: string; favorite?: boolean }> {
  const user = await requireUser();
  if (!isUuid(productId)) return { error: "Produto inválido." };
  const supabase = await createClient();

  if (favorite) {
    const { error } = await supabase.from("favorites").insert({ user_id: user.id, product_id: productId });
    // 23505 = já estava nos favoritos: resultado é o mesmo.
    if (error && error.code !== "23505") return { error: "Não foi possível favoritar." };
  } else {
    const { error } = await supabase.from("favorites").delete().eq("user_id", user.id).eq("product_id", productId);
    if (error) return { error: "Não foi possível remover dos favoritos." };
  }
  revalidatePath("/favoritos");
  revalidatePath("/dashboard");
  return { favorite };
}

export async function saveAffiliateLinkAction(productId: string, _: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  if (!isUuid(productId)) return { error: "Produto inválido." };
  const parsed = affiliateLinkSchema.safeParse({ url: formData.get("url") });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  const supabase = await createClient();
  const { data: updated, error: updError } = await supabase
    .from("affiliate_links")
    .update({ url: parsed.data.url })
    .eq("user_id", user.id)
    .eq("product_id", productId)
    .select("id");
  if (updError) return { error: "Não foi possível salvar o link." };
  if (!updated?.length) {
    const { error } = await supabase.from("affiliate_links").insert({ user_id: user.id, product_id: productId, url: parsed.data.url });
    if (error) return { error: "Não foi possível salvar o link." };
  }
  revalidatePath("/produtos/[slug]", "page");
  return { ok: true, message: "Link salvo." };
}

export async function deleteAffiliateLinkAction(productId: string): Promise<{ error?: string }> {
  const user = await requireUser();
  if (!isUuid(productId)) return { error: "Produto inválido." };
  const supabase = await createClient();
  const { error } = await supabase.from("affiliate_links").delete().eq("user_id", user.id).eq("product_id", productId);
  if (error) return { error: "Não foi possível remover o link." };
  revalidatePath("/produtos/[slug]", "page");
  return {};
}
