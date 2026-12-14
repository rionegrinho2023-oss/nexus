import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FormSkeleton } from "@/components/ui/form-skeleton";
import { SignUpForm } from "./signup-form";

async function SignUpFormWithParams({ searchParams }: { searchParams: PageProps<"/cadastro">["searchParams"] }) {
  const { plano } = await searchParams;
  return <SignUpForm plan={Array.isArray(plano) ? plano[0] : plano} />;
}

export const metadata: Metadata = { title: "Criar conta" };

export default function SignUpPage({ searchParams }: PageProps<"/cadastro">) {
  return (
    <>
      <h1 className="text-2xl font-bold">Criar conta</h1>
      <p className="mt-1 text-sm text-muted">Comece seu negócio de afiliado no NEXUS.</p>
      <div className="mt-6">
        <Suspense fallback={<FormSkeleton fields={4} />}>
          <SignUpFormWithParams searchParams={searchParams} />
        </Suspense>
      </div>
      <p className="mt-6 text-center text-sm text-muted">
        Já tem conta?{" "}
        <Link href="/login" className="font-semibold text-brand-300 hover:text-brand">
          Entrar
        </Link>
      </p>
    </>
  );
}
