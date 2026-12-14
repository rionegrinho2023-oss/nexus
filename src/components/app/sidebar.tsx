"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { Menu, ShieldCheck, X } from "lucide-react";
import { APP_NAV } from "@/config/app-nav";
import { Logo } from "@/components/ui";
import { cn } from "@/lib/utils";

type NavProps = { isAdmin: boolean; onNavigate?: () => void };

/** O caminho atual só existe no navegador; até lá o menu aparece sem item destacado. */
function NavLinks(props: NavProps) {
  return (
    <Suspense fallback={<NavList {...props} pathname={null} />}>
      <NavLinksWithPath {...props} />
    </Suspense>
  );
}

function NavLinksWithPath(props: NavProps) {
  return <NavList {...props} pathname={usePathname()} />;
}

function NavList({ isAdmin, onNavigate, pathname }: NavProps & { pathname: string | null }) {
  const isActive = (href: string) => pathname !== null && (pathname === href || pathname.startsWith(`${href}/`));
  return (
    <nav aria-label="Menu da plataforma" className="grid gap-6">
      {APP_NAV.map((group) => (
        <div key={group.title}>
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-muted/80">{group.title}</p>
          <ul className="mt-2 grid gap-0.5">
            {group.items.map(({ href, label, icon: Icon, phase }) => (
              <li key={href}>
                <Link
                  href={href}
                  onClick={onNavigate}
                  aria-current={isActive(href) ? "page" : undefined}
                  className={cn(
                    "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-ink-soft transition-colors hover:bg-white/5 hover:text-ink",
                    isActive(href) && "bg-brand/12 text-ink shadow-[inset_2px_0_0_var(--color-brand)]",
                  )}
                >
                  <Icon className={cn("size-4.5 shrink-0", isActive(href) ? "text-brand" : "text-muted group-hover:text-ink-soft")} />
                  <span className="flex-1">{label}</span>
                  {phase && <span className="rounded-full border border-line px-1.5 py-px text-[10px] text-muted">em breve</span>}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {isAdmin && (
        <div>
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-muted/80">Administração</p>
          <ul className="mt-2">
            <li>
              <Link
                href="/admin"
                onClick={onNavigate}
                aria-current={isActive("/admin") ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-ink-soft hover:bg-white/5 hover:text-ink",
                  isActive("/admin") && "bg-brand/12 text-ink",
                )}
              >
                <ShieldCheck className="size-4.5 text-brand" /> Painel admin
              </Link>
            </li>
          </ul>
        </div>
      )}
    </nav>
  );
}

export function Sidebar({ isAdmin, footer }: { isAdmin: boolean; footer?: ReactNode }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      {/* Desktop */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-surface/60 px-3 py-5 lg:flex">
        <Logo href="/dashboard" className="px-3" />
        <div className="mt-8 flex-1 overflow-y-auto pr-1">
          <NavLinks isAdmin={isAdmin} />
        </div>
        {footer}
      </aside>

      {/* Mobile */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-bg/90 px-4 py-3 backdrop-blur lg:hidden">
        <Logo href="/dashboard" />
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Abrir menu"
          aria-expanded={open}
          className="grid size-10 place-items-center rounded-xl border border-line-strong"
        >
          <Menu className="size-5" />
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Fechar menu" className="absolute inset-0 bg-black/70" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85%] flex-col border-r border-line bg-surface px-3 py-5">
            <div className="flex items-center justify-between px-3">
              <Logo href="/dashboard" />
              <button type="button" onClick={() => setOpen(false)} aria-label="Fechar menu" className="grid size-9 place-items-center rounded-lg hover:bg-white/5">
                <X className="size-5" />
              </button>
            </div>
            <div className="mt-8 flex-1 overflow-y-auto">
              <NavLinks isAdmin={isAdmin} onNavigate={() => setOpen(false)} />
            </div>
            {footer}
          </div>
        </div>
      )}
    </>
  );
}
