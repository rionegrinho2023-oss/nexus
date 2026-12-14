"use client";

import { useActionState } from "react";
import { Alert, Field, SubmitButton } from "@/components/ui/form";
import type { FormState } from "@/lib/validation/auth";
import { forgotPasswordAction } from "../actions";

export function ForgotForm() {
  const [state, action] = useActionState<FormState, FormData>(forgotPasswordAction, {});
  if (state.ok) return <Alert tone="success">{state.message}</Alert>;
  return (
    <form action={action} className="grid gap-4" noValidate>
      {state.error && <Alert>{state.error}</Alert>}
      <Field label="E-mail da conta" name="email" type="email" autoComplete="email" required errors={state.fieldErrors?.email} />
      <SubmitButton pendingLabel="Enviando...">Enviar link</SubmitButton>
    </form>
  );
}
