"use client";

import { useActionState } from "react";
import { Alert, Field, SubmitButton } from "@/components/ui/form";
import type { FormState } from "@/lib/validation/auth";
import { verifyMfaLoginAction } from "../actions";

export function MfaLoginForm({ next }: { next: string }) {
  const [state, action] = useActionState<FormState, FormData>(verifyMfaLoginAction, {});
  return (
    <form action={action} className="grid gap-4" noValidate>
      <input type="hidden" name="next" value={next} />
      {state.error && <Alert>{state.error}</Alert>}
      <Field
        label="Código"
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9 ]*"
        maxLength={7}
        required
        autoFocus
        errors={state.fieldErrors?.code}
      />
      <SubmitButton className="w-full" pendingLabel="Conferindo...">
        Confirmar
      </SubmitButton>
    </form>
  );
}
