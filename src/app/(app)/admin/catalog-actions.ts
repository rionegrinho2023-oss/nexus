"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { isMissingColumn, isUuid } from "@/lib/utils";
import { toFieldErrors, type FormState } from "@/lib/validation/auth";
import { categorySchema, materialSchema, productSchema, videoSchema } from "@/lib/validation/catalog";

/**
 * Ações do catálogo. Cada uma chama requireAdmin() e o banco checa is_admin()
 * de novo pelo RLS. Toda mudança vai para admin_logs por gatilho no banco.
 */

function revalidateCatalog() {
  revalidatePath("/marketplace");
  revalidatePath("/videos");
  revalidatePath("/favoritos");
  revalidatePath("/admin", "layout");
  revalidatePath("/produtos/[slug]", "page");
}

const DUPLICATE = "23505";

function productInput(formData: FormData) {
  return {
    name: formData.get("name"),
    slug: formData.get("slug") ?? "",
    categoryId: formData.get("categoryId") ?? "",
    description: formData.get("description") ?? "",
    imageUrl: formData.get("imageUrl") ?? "",
    affiliateProgramUrl: formData.get("affiliateProgramUrl") ?? "",
    price: formData.get("price"),
    commission: formData.get("commission"),
    platform: formData.get("platform"),
    productType: formData.get("productType"),
    isPublished: formData.get("isPublished"),
    isDemo: formData.get("isDemo"),
  };
}

function productRow(d: ReturnType<typeof productSchema.parse>) {
  return {
    name: d.name,
    slug: d.slug,
    category_id: d.categoryId,
    description: d.description || null,
    image_url: d.imageUrl,
    affiliate_program_url: d.affiliateProgramUrl,
    price_cents: d.price,
    commission_cents: d.commission,
    source_platform: d.platform,
    product_type: d.productType,
    is_published: d.isPublished,
    is_demo: d.isDemo,
  };
}

export async function saveProductAction(productId: string | null, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  if (productId !== null && !isUuid(productId)) return { error: "Produto inválido." };
  const parsed = productSchema.safeParse(productInput(formData));
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };

  const supabase = await createClient();
  // Salvar pelo formulário = o admin revisou (preço e comissão são obrigatórios aqui).
  const save = (row: Record<string, unknown>) =>
    productId
      ? supabase.from("products").update(row).eq("id", productId).select("id").maybeSingle()
      : supabase.from("products").insert(row).select("id").single();
  const row = productRow(parsed.data);
  let { data, error } = await save({ ...row, needs_review: false });
  if (isMissingColumn(error)) ({ data, error } = await save(row));
  if (error) {
    if (error.code === DUPLICATE) return { fieldErrors: { slug: ["Já existe um produto com esse endereço."] } };
    if (error.code === "23514") return { fieldErrors: { price: ["Para publicar, preencha o preço e a comissão."] } };
    return { error: "Não foi possível salvar o produto." };
  }
  if (!data) return { error: "Produto não encontrado." };
  revalidateCatalog();
  if (!productId) redirect(`/admin/produtos/${data.id}?criado=1`);
  return { ok: true, message: "Produto salvo." };
}

export async function setProductPublishedAction(productId: string, published: boolean): Promise<{ error?: string }> {
  await requireAdmin();
  if (!isUuid(productId)) return { error: "Produto inválido." };
  const supabase = await createClient();
  const update = (row: Record<string, boolean>) => supabase.from("products").update(row).eq("id", productId).select("id");
  let { data, error } = await update(published ? { is_published: true, needs_review: false } : { is_published: false });
  if (isMissingColumn(error)) ({ data, error } = await update({ is_published: published }));
  if (error?.code === "23514") return { error: "Preencha o preço e a comissão antes de publicar." };
  if (error || !data?.length) return { error: "Não foi possível alterar." };
  revalidateCatalog();
  return {};
}

export async function deleteProductAction(productId: string): Promise<{ error?: string }> {
  await requireAdmin();
  if (!isUuid(productId)) return { error: "Produto inválido." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("products").delete().eq("id", productId).select("id");
  if (error || !data?.length) return { error: "Não foi possível excluir." };
  revalidateCatalog();
  return {};
}

export async function saveCategoryAction(categoryId: string | null, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  if (categoryId !== null && !isUuid(categoryId)) return { error: "Categoria inválida." };
  const parsed = categorySchema.safeParse({ name: formData.get("name"), slug: formData.get("slug") ?? "", sortOrder: formData.get("sortOrder") || 0 });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };
  const supabase = await createClient();
  const row = { name: parsed.data.name, slug: parsed.data.slug, sort_order: parsed.data.sortOrder };
  const { data, error } = categoryId
    ? await supabase.from("categories").update(row).eq("id", categoryId).select("id")
    : await supabase.from("categories").insert(row).select("id");
  if (error) {
    if (error.code === DUPLICATE) return { fieldErrors: { slug: ["Já existe uma categoria com esse endereço."] } };
    return { error: "Não foi possível salvar a categoria." };
  }
  if (!data?.length) return { error: "Categoria não encontrada." };
  revalidateCatalog();
  return { ok: true, message: categoryId ? "Categoria salva." : "Categoria criada." };
}

export async function deleteCategoryAction(categoryId: string): Promise<{ error?: string }> {
  await requireAdmin();
  if (!isUuid(categoryId)) return { error: "Categoria inválida." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("categories").delete().eq("id", categoryId).select("id");
  if (error || !data?.length) return { error: "Não foi possível excluir." };
  revalidateCatalog();
  return {};
}

export async function addVideoAction(productId: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  if (!isUuid(productId)) return { error: "Produto inválido." };
  const parsed = videoSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description") ?? "",
    videoUrl: formData.get("videoUrl") ?? "",
    thumbnailUrl: formData.get("thumbnailUrl") ?? "",
    durationSeconds: formData.get("durationSeconds") ?? "",
    format: formData.get("format") || undefined,
    style: formData.get("style") ?? "",
    isDownloadable: formData.get("isDownloadable"),
  });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };
  const d = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.from("videos").insert({
    product_id: productId,
    title: d.title,
    description: d.description || null,
    video_url: d.videoUrl,
    thumbnail_url: d.thumbnailUrl,
    duration_seconds: d.durationSeconds,
    format: d.format ?? null,
    style: d.style || null,
    is_downloadable: d.isDownloadable,
  });
  if (error) return { error: "Não foi possível adicionar o vídeo." };
  revalidateCatalog();
  return { ok: true, message: "Vídeo adicionado." };
}

export async function addMaterialAction(productId: string, _: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  if (!isUuid(productId)) return { error: "Produto inválido." };
  const parsed = materialSchema.safeParse({
    title: formData.get("title"),
    kind: formData.get("kind"),
    fileUrl: formData.get("fileUrl") ?? "",
    isDownloadable: formData.get("isDownloadable"),
  });
  if (!parsed.success) return { fieldErrors: toFieldErrors(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase.from("promo_materials").insert({
    product_id: productId,
    title: parsed.data.title,
    kind: parsed.data.kind,
    file_url: parsed.data.fileUrl,
    is_downloadable: parsed.data.isDownloadable,
  });
  if (error) return { error: "Não foi possível adicionar o material." };
  revalidateCatalog();
  return { ok: true, message: "Material adicionado." };
}

export async function deleteMediaAction(kind: "video" | "material", id: string): Promise<{ error?: string }> {
  await requireAdmin();
  if (!isUuid(id) || (kind !== "video" && kind !== "material")) return { error: "Item inválido." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from(kind === "video" ? "videos" : "promo_materials")
    .delete()
    .eq("id", id)
    .select("id");
  if (error || !data?.length) return { error: "Não foi possível excluir." };
  revalidateCatalog();
  return {};
}
