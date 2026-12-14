"use client";

import { useActionState, useEffect, useRef } from "react";
import { Alert, Field, SubmitButton } from "@/components/ui/form";
import type { FormState } from "@/lib/validation/auth";
import { changePasswordAction, deleteAccountAction, updateProfileAction } from "./actions";

export function ProfileForm({ fullName }: { fullName: string }) {
  const [state, action] = useActionState<FormState, FormData>(updateProfileAction, {});
  return (
    <form action={action} className="grid gap-4" noValidate>
      {state.error && <Alert>{state.error}</Alert>}
      {state.ok && <Alert tone="success">{state.message}</Alert>}
      <Field label="Nome" name="fullName" defaultValue={fullName} autoComplete="name" required maxLength={80} errors={state.fieldErrors?.fullName} />
      <SubmitButton className="sm:w-fit" pendingLabel="Salvando...">
        Salvar nome
      </SubmitButton>
    </form>
  );
}

export function PasswordForm() {
  const [state, action] = useActionState<FormState, FormData>(changePasswordAction, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="grid gap-4" noValidate>
      {state.error && <Alert>{state.error}</Alert>}
      {state.ok && <Alert tone="success">{state.message}</Alert>}
      <Field label="Senha atual" name="currentPassword" type="password" autoComplete="current-password" required errors={state.fieldErrors?.currentPassword} />
      <Field label="Nova senha" name="password" type="password" autoComplete="new-password" required hint="Mínimo de 8 caracteres, com letras e números." errors={state.fieldErrors?.password} />
      <Field label="Confirmar nova senha" name="confirmPassword" type="password" autoComplete="new-password" required errors={state.fieldErrors?.confirmPassword} />
      <SubmitButton className="sm:w-fit" pendingLabel="Alterando...">
        Alterar senha
      </SubmitButton>
    </form>
  );
}

export function DeleteAccountForm() {
  const [state, action] = useActionState<FormState, FormData>(deleteAccountAction, {});
  return (
    <form action={action} className="grid gap-4" noValidate>
      {state.error && <Alert>{state.error}</Alert>}
      <Field label="Sua senha" name="currentPassword" type="password" autoComplete="current-password" required errors={state.fieldErrors?.currentPassword} />
      <Field label="Digite EXCLUIR para confirmar" name="confirm" autoComplete="off" required errors={state.fieldErrors?.confirm} />
      <SubmitButton className="sm:w-fit bg-danger hover:bg-danger/90" pendingLabel="Excluindo...">
        Excluir minha conta
      </SubmitButton>
    </form>
  );
}
