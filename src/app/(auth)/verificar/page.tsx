import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { signOutAction } from "../actions";
import { getAuthState } from "@/lib/auth/dal";
import { safeNextPath } from "@/lib/auth/paths";
import { firstParams } from "@/lib/validation/catalog";
import { MfaLoginForm } from "./mfa-login-form";

export const metadata: Metadata = { title: "Verificação em duas etapas", robots: { index: false, follow: false } };

async function VerifyContent({ searchParams }: { searchParams: PageProps<"/verificar">["searchParams"] }) {
  const state = await getAuthState();
  const next = safeNextPath(firstParams(await searchParams).next);
  if (!state.user) redirect("/login");
  if (!state.mfaPending) redirect(next);
  return <MfaLoginForm next={next} />;
}

export default function VerifyPage({ searchParams }: PageProps<"/verificar">) {
  return (
    <>
      <h1 className="text-2xl font-bold">Verificação em duas etapas</h1>
      <p className="mt-1 text-sm text-muted">Abra o app autenticador no celular e digite o código de 6 números do NEXUS.</p>
      <div className="mt-6">
        <Suspense fallback={<p className="text-sm text-muted">Carregando…</p>}>
          <VerifyContent searchParams={searchParams} />
        </Suspense>
      </div>
      <form action={signOutAction} className="mt-6 text-center">
        <button type="submit" className="text-sm font-semibold text-brand-300 hover:text-brand">
          Sair e entrar com outra conta
        </button>
      </form>
    </>
  );
}
