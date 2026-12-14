"use client";

import { useActionState } from "react";
import { Alert, Field, SubmitButton } from "@/components/ui/form";
import { PLANS } from "@/config/plans";
import { cn, formatBRL } from "@/lib/utils";
import type { FormState } from "@/lib/validation/auth";
import { signUpAction } from "../actions";

export function SignUpForm({ plan }: { plan?: string }) {
  const initialPlan = plan === "plus" || plan === "pro" ? plan : "";
  const [state, action] = useActionState<FormState, FormData>(signUpAction, {});

  if (state.ok) return <Alert tone="success">{state.message}</Alert>;

  return (
    <form action={action} className="grid gap-4" noValidate>
      {state.error && <Alert>{state.error}</Alert>}
      <Field label="Nome" name="fullName" autoComplete="name" required maxLength={80} errors={state.fieldErrors?.fullName} />
      <Field label="E-mail" name="email" type="email" autoComplete="email" required errors={state.fieldErrors?.email} />
      <Field
        label="Senha"
        name="password"
        type="password"
        autoComplete="new-password"
        required
        hint="Mínimo de 8 caracteres, com letras e números."
        errors={state.fieldErrors?.password}
      />
      <Field label="Confirmar senha" name="confirmPassword" type="password" autoComplete="new-password" required errors={state.fieldErrors?.confirmPassword} />

      <fieldset className="grid gap-2">
        <legend className="mb-1.5 text-sm font-medium text-ink-soft">Plano de interesse (opcional)</legend>
        <div className="grid grid-cols-2 gap-2">
          {PLANS.map((p) => (
            <label
              key={p.id}
              className={cn(
                "cursor-pointer rounded-xl border border-line-strong bg-black/30 p-3 text-sm transition-colors has-checked:border-brand has-checked:bg-brand/10 has-focus-visible:ring-2 has-focus-visible:ring-brand/40",
              )}
            >
              <input type="radio" name="plan" value={p.id} defaultChecked={initialPlan === p.id} className="sr-only" />
              <span className="block font-bold">{p.name}</span>
              <span className="text-xs text-muted">{formatBRL(p.priceCents)}/mês</span>
            </label>
          ))}
        </div>
        <p className="text-xs text-muted">A assinatura e o pagamento são feitos depois, dentro da plataforma.</p>
      </fieldset>

      <SubmitButton pendingLabel="Criando conta...">Criar conta</SubmitButton>
    </form>
  );
}
