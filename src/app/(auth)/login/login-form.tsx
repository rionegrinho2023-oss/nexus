"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Alert, Field, SubmitButton } from "@/components/ui/form";
import type { FormState } from "@/lib/validation/auth";
import { signInAction } from "../actions";

export function LoginForm({ next, error, notice }: { next?: string; error?: string; notice?: string }) {
  const [state, action] = useActionState<FormState, FormData>(signInAction, {});
  const linkError = error === "link";
  return (
    <form action={action} className="grid gap-4" noValidate>
      <input type="hidden" name="next" value={next ?? ""} />
      {linkError && <Alert>Esse link é inválido ou expirou. Tente de novo.</Alert>}
      {error === "confirmado" && <Alert tone="success">E-mail confirmado. Entre com seu e-mail e senha.</Alert>}
      {error === "recuperacao" && (
        <Alert>Abra o link de nova senha no mesmo navegador em que você pediu, ou peça um link novo.</Alert>
      )}
      {notice === "alterada" && <Alert tone="success">Senha alterada. Entre com a nova senha.</Alert>}
      {state.error && <Alert>{state.error}</Alert>}
      <Field label="E-mail" name="email" type="email" autoComplete="email" required errors={state.fieldErrors?.email} />
      <Field label="Senha" name="password" type="password" autoComplete="current-password" required errors={state.fieldErrors?.password} />
      <div className="-mt-1 text-right">
        <Link href="/recuperar-senha" className="text-sm text-brand-300 hover:text-brand">
          Esqueci minha senha
        </Link>
      </div>
      <SubmitButton pendingLabel="Entrando...">Entrar</SubmitButton>
    </form>
  );
}
