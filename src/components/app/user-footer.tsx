import { LogOut } from "lucide-react";
import Link from "next/link";
import { signOutAction } from "@/app/(auth)/actions";

export function UserFooter({ name, email, isAdmin }: { name: string; email: string; isAdmin: boolean }) {
  const initials = (name || email || "?")
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  return (
    <div className="mt-4 flex items-center gap-3 rounded-2xl border border-line bg-black/30 p-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand/20 text-sm font-bold text-brand-300" aria-hidden>
        {initials}
      </span>
      <div className="min-w-0 flex-1">
        {name ? (
          <p className="truncate text-sm font-semibold">{name}</p>
        ) : (
          <Link href="/configuracoes" className="block truncate text-sm font-semibold text-brand-300 hover:text-brand">
            Adicionar seu nome
          </Link>
        )}
        <p className="truncate text-xs text-muted">{isAdmin ? "Administrador" : email}</p>
      </div>
      <form action={signOutAction}>
        <button type="submit" aria-label="Sair da conta" title="Sair" className="grid size-9 place-items-center rounded-lg text-muted hover:bg-white/5 hover:text-ink">
          <LogOut className="size-4" />
        </button>
      </form>
    </div>
  );
}
