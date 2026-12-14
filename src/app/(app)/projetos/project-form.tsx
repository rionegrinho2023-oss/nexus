"use client";

import { useActionState, useEffect, useRef } from "react";
import { Alert, Field, SubmitButton } from "@/components/ui/form";
import type { FormState } from "@/lib/validation/auth";
import { createProjectAction } from "./actions";

export function ProjectForm() {
  const [state, action] = useActionState<FormState, FormData>(createProjectAction, {});
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} className="grid gap-4" noValidate>
      {state.error && <Alert>{state.error}</Alert>}
      {state.ok && <Alert tone="success">{state.message}</Alert>}
      <Field label="Nome do projeto" name="name" required maxLength={120} placeholder="Ex.: Fones Bluetooth – TikTok" errors={state.fieldErrors?.name} />
      <div className="grid gap-1.5">
        <label htmlFor="project-description" className="text-sm font-medium text-ink-soft">
          Descrição (opcional)
        </label>
        <textarea
          id="project-description"
          name="description"
          rows={3}
          maxLength={2000}
          className="w-full rounded-xl border border-line-strong bg-black/40 px-4 py-3 text-base text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30"
          placeholder="Objetivo, público, observações…"
        />
        {state.fieldErrors?.description && <p className="text-xs text-danger">{state.fieldErrors.description[0]}</p>}
      </div>
      <SubmitButton pendingLabel="Criando...">Criar projeto</SubmitButton>
    </form>
  );
}
