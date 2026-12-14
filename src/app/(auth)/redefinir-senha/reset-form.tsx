"use client";

import { useActionState } from "react";
import { Alert, Field, SubmitButton } from "@/components/ui/form";
import type { FormState } from "@/lib/validation/auth";
import { resetPasswordAction } from "../actions";

export function ResetForm() {
  const [state, action] = useActionState<FormState, FormData>(resetPasswordAction, {});
  return (
    <form action={action} className="grid gap-4" noValidate>
      {state.error && <Alert>{state.error}</Alert>}
      <Field label="Nova senha" name="password" type="password" autoComplete="new-password" required hint="Mínimo de 8 caracteres, com letras e números." errors={state.fieldErrors?.password} />
      <Field label="Confirmar nova senha" name="confirmPassword" type="password" autoComplete="new-password" required errors={state.fieldErrors?.confirmPassword} />
      <SubmitButton pendingLabel="Salvando...">Salvar nova senha</SubmitButton>
    </form>
  );
}
