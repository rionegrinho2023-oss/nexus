import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { listCategoriesForAdmin } from "@/lib/data/admin-catalog";
import { isAiConfigured } from "@/lib/ai/claude";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "Novo produto · Admin", robots: { index: false, follow: false } };

export default async function NewProductPage() {
  const { categories } = await listCategoriesForAdmin();
  return (
    <>
      <Link href="/admin/produtos" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
        <ChevronLeft className="size-4" /> Produtos
      </Link>
      <PageHeader title="Novo produto" description="Vídeos e materiais podem ser adicionados depois de criar." />
      <section className="card p-5">
        <ProductForm aiEnabled={isAiConfigured()} categories={categories} />
      </section>
    </>
  );
}
