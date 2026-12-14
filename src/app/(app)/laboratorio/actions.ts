"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/dal";
import { insertTrackingLink } from "@/lib/data/tracking";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/utils";
import { isQuotaError } from "@/lib/db-errors";
import type { FormState } from "@/lib/validation/auth";

const variantSchema = z.object({
  title: z.string().trim().min(1, "Dê um nome à variação.").max(160, "Até 160 caracteres."),
  body: z.string().trim().max(5000, "Até 5000 caracteres."),
});

const testSchema = z.object({
  productId: z.string().refine(isUuid, "Escolha o produto."),
  name: z.string().trim().min(2, "Dê um nome ao teste.").max(120, "Até 120 caracteres."),
  variants: z.array(variantSchema).min(2, "Preencha pelo menos 2 variações.").max(4),
});

export async function createTestAction(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const rawVariants = [0, 1, 2, 3]
    .map((i) => ({ title: String(formData.get(`v${i}_title`) ?? ""), body: String(formData.get(`v${i}_body`) ?? "") }))
    .filter((v) => v.title.trim() || v.body.trim());
  const parsed = testSchema.safeParse({ productId: formData.get("productId") ?? "", name: formData.get("name") ?? "", variants: rawVariants });
  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const i of parsed.error.issues) {
      const key = i.path[0] === "variants" && typeof i.path[1] === "number" ? `v${i.path[1]}_${String(i.path[2])}` : String(i.path[0]);
      (fieldErrors[key] ??= []).push(i.message);
    }
    return { fieldErrors, error: fieldErrors.variants?.[0] };
  }
  const d = parsed.data;
  const supabase = await createClient();

  // O destino é o link de afiliado que o usuário salvou para o produto.
  const { data: aff } = await supabase.from("affiliate_links").select("url").eq("user_id", user.id).eq("product_id", d.productId).maybeSingle();
  if (!aff?.url) return { error: "Salve seu link de afiliado neste produto antes de criar o teste." };

  const { count } = await supabase.from("creative_tests").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("status", "running");
  if ((count ?? 0) >= 20) return { error: "Você tem 20 testes em andamento. Encerre algum para criar outro." };

  const { data: test, error } = await supabase.from("creative_tests").insert({ user_id: user.id, product_id: d.productId, name: d.name }).select("id").single();
  if (isQuotaError(error)) return { error: "Limite de 200 testes atingido. Apague algum antigo para criar outro." };
  if (error || !test) return { error: "Não foi possível criar o teste." };

  const rollback = async () => {
    await supabase.from("creative_tests").delete().eq("id", test.id).eq("user_id", user.id);
  };
  for (const [i, v] of d.variants.entries()) {
    const { data: asset, error: aErr } = await supabase
      .from("creative_assets")
      .insert({ user_id: user.id, product_id: d.productId, test_id: test.id, title: v.title, body: v.body || null, kind: "texto" })
      .select("id")
      .single();
    if (aErr || !asset) {
      await rollback();
      return { error: "Não foi possível salvar as variações." };
    }
    const link = await insertTrackingLink(supabase, {
      userId: user.id,
      productId: d.productId,
      destination: aff.url as string,
      label: `${d.name} · ${String.fromCharCode(65 + i)}`.slice(0, 80),
      creativeId: asset.id as string,
    });
    if (!link) {
      await rollback();
      return { error: "Não foi possível criar os links das variações." };
    }
  }
  revalidatePath("/laboratorio");
  redirect(`/laboratorio/${test.id}`);
}

export async function setTestStatusAction(testId: string, status: "running" | "finished"): Promise<{ error?: string }> {
  const user = await requireUser();
  if (!isUuid(testId) || (status !== "running" && status !== "finished")) return { error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.from("creative_tests").update({ status }).eq("id", testId).eq("user_id", user.id);
  if (error) return { error: "Não foi possível atualizar o teste." };
  // Encerrar pausa os links das variações; reabrir reativa.
  const { data: assets } = await supabase.from("creative_assets").select("id").eq("test_id", testId).eq("user_id", user.id);
  const ids = (assets ?? []).map((a) => a.id as string);
  if (ids.length) await supabase.from("tracking_links").update({ is_active: status === "running" }).eq("user_id", user.id).in("creative_asset_id", ids);
  revalidatePath("/laboratorio", "layout");
  return {};
}

export async function deleteTestAction(testId: string): Promise<{ error?: string }> {
  const user = await requireUser();
  if (!isUuid(testId)) return { error: "Teste inválido." };
  const supabase = await createClient();
  const { error } = await supabase.from("creative_tests").delete().eq("id", testId).eq("user_id", user.id);
  if (error) return { error: "Não foi possível apagar o teste." };
  revalidatePath("/laboratorio", "layout");
  redirect("/laboratorio");
}
