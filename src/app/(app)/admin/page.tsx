import type { Metadata } from "next";
import Link from "next/link";
import { Package, Tags, Video } from "lucide-react";
import { Alert } from "@/components/ui/form";
import { PageHeader } from "@/components/app/page-header";
import { getAdminOverview } from "@/lib/data/admin";

export const metadata: Metadata = { title: "Admin", robots: { index: false, follow: false } };

export default async function AdminPage() {
  const { overview, failed } = await getAdminOverview();
  const cards = overview
    ? [
        { label: "Usuários", value: overview.users },
        { label: "Administradores", value: overview.admins },
        { label: "Assinaturas ativas", value: overview.active_subscriptions },
        { label: "Produtos", value: overview.products },
        { label: "Projetos", value: overview.projects },
        { label: "Campanhas", value: overview.campaigns },
        { label: "Créditos consumidos", value: overview.credits_consumed },
      ]
    : [];

  return (
    <>
      <PageHeader title="Visão geral" description="Números reais do banco, lidos agora." />
      {failed && <Alert>Não foi possível carregar os indicadores.</Alert>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="card p-5">
            <p className="text-sm text-muted">{c.label}</p>
            <p className="mt-2 text-2xl font-bold">{Number(c.value).toLocaleString("pt-BR")}</p>
          </div>
        ))}
      </div>
      <section className="card mt-4 p-5" aria-labelledby="catalogo">
        <h2 id="catalogo" className="font-semibold">
          Catálogo
        </h2>
        <ul className="mt-4 grid gap-2 sm:grid-cols-3">
          {[
            { href: "/admin/produtos", label: "Produtos", text: "Cadastrar, publicar, vídeos e materiais", icon: Package },
            { href: "/admin/produtos/novo", label: "Novo produto", text: "Adicionar ao marketplace", icon: Video },
            { href: "/admin/categorias", label: "Categorias", text: "Criar e ordenar", icon: Tags },
          ].map(({ href, label, text, icon: Icon }) => (
            <li key={href}>
              <Link href={href} className="flex items-center gap-3 rounded-xl border border-line p-3 text-sm hover:border-brand/40">
                <Icon className="size-4 text-brand" />
                <span>
                  <span className="block font-medium">{label}</span>
                  <span className="block text-xs text-muted">{text}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
