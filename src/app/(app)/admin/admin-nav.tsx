"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/admin", label: "Visão geral" },
  { href: "/admin/produtos", label: "Produtos" },
  { href: "/admin/categorias", label: "Categorias" },
  { href: "/admin/vitrine", label: "Vitrine viral" },
  { href: "/admin/usuarios", label: "Usuários" },
  { href: "/admin/logs", label: "Registro de ações" },
  { href: "/admin/seguranca", label: "Segurança" },
];

export function AdminNav() {
  return (
    <Suspense fallback={<AdminNavList pathname={null} />}>
      <AdminNavWithPath />
    </Suspense>
  );
}

function AdminNavWithPath() {
  return <AdminNavList pathname={usePathname()} />;
}

function AdminNavList({ pathname }: { pathname: string | null }) {
  const isActive = (href: string) =>
    pathname !== null && (href === "/admin" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));
  return (
    <nav aria-label="Seções do admin" className="mb-6 flex gap-1 overflow-x-auto rounded-full border border-line bg-surface/60 p-1">
      {LINKS.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          aria-current={isActive(l.href) ? "page" : undefined}
          className={cn("whitespace-nowrap rounded-full px-4 py-2 text-sm text-ink-soft hover:text-ink", isActive(l.href) && "bg-brand text-white hover:text-white")}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
