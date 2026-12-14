import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FormSkeleton } from "@/components/ui/form-skeleton";
import { LoginForm } from "./login-form";

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function LoginFormWithParams({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const p = await searchParams;
  return <LoginForm next={first(p.next)} error={first(p.erro)} notice={first(p.senha)} />;
}

export const metadata: Metadata = { title: "Entrar" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <>
      <h1 className="text-2xl font-bold">Entrar</h1>
      <p className="mt-1 text-sm text-muted">Acesse seu painel de afiliado.</p>
      <div className="mt-6">
        <Suspense fallback={<FormSkeleton />}>
          <LoginFormWithParams searchParams={searchParams} />
        </Suspense>
      </div>
      <p className="mt-6 text-center text-sm text-muted">
        Ainda não tem conta?{" "}
        <Link href="/cadastro" className="font-semibold text-brand-300 hover:text-brand">
          Criar conta
        </Link>
      </p>
    </>
  );
}
