import { Menu, X } from "lucide-react";
import { Suspense } from "react";
import { landingNav } from "@/config/site";
import { Container, Logo } from "@/components/ui";
import { GuestMobileActions, NavbarSessionActions } from "./session-actions";

/**
 * Navbar da landing. Menu mobile feito com <details> para funcionar
 * mesmo sem JavaScript.
 */
export function Navbar() {
  return (
    <header className="sticky top-0 z-50 border-b border-line bg-bg/75 backdrop-blur-xl">
      <Container className="flex h-18 items-center justify-between gap-6">
        <Logo />

        <nav aria-label="Principal" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {landingNav.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  className="rounded-full px-4 py-2 text-sm font-medium text-ink-soft transition-colors hover:bg-white/5 hover:text-ink"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="hidden min-h-9 min-w-44 items-center justify-end gap-2 lg:flex">
          <Suspense fallback={null}>
            <NavbarSessionActions />
          </Suspense>
        </div>

        <details className="group relative lg:hidden">
          <summary
            aria-label="Abrir menu"
            className="grid size-11 cursor-pointer place-items-center rounded-full border border-line-strong bg-surface-2"
          >
            <Menu className="size-5 group-open:hidden" />
            <X className="hidden size-5 group-open:block" />
          </summary>
          <div className="card absolute right-0 top-14 w-64 p-3 shadow-2xl">
            <ul className="flex flex-col">
              {landingNav.map((item) => (
                <li key={item.href}>
                  <a href={item.href} className="block rounded-xl px-3 py-3 text-sm font-medium text-ink-soft hover:bg-white/5 hover:text-ink">
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
            <div className="mt-2 grid gap-2 border-t border-line pt-3">
              <Suspense fallback={<GuestMobileActions />}>
                <NavbarSessionActions mobile />
              </Suspense>
            </div>
          </div>
        </details>
      </Container>
    </header>
  );
}
