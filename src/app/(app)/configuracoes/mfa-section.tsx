"use client";

import { useActionState, useState, useTransition } from "react";
import { ShieldCheck, ShieldOff } from "lucide-react";
import { buttonClasses } from "@/components/ui";
import { Alert, Field, SubmitButton } from "@/components/ui/form";
import type { FormState } from "@/lib/validation/auth";
import { confirmMfaEnrollAction, disableMfaAction, startMfaEnrollAction, type EnrollState } from "./mfa-actions";

export function MfaSection({ enabled, adminRequired }: { enabled: boolean; adminRequired: boolean }) {
  const [enroll, setEnroll] = useState<EnrollState | null>(null);
  const [startError, setStartError] = useState<string | null>(null);
  const [disableState, setDisableState] = useState<FormState>({});
  const [pending, start] = useTransition();

  if (enabled) {
    return (
      <div className="grid gap-3">
        <p className="flex items-center gap-2 text-sm">
          <ShieldCheck className="size-4 text-success" /> Ativa. O login pede o código do app autenticador.
        </p>
        {disableState.error && <Alert>{disableState.error}</Alert>}
        {adminRequired ? (
          <p className="text-xs text-muted">Contas de administrador precisam manter a verificação ativa.</p>
        ) : (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (!window.confirm("Desativar a verificação em duas etapas? Sua conta fica protegida só pela senha.")) return;
              start(async () => setDisableState(await disableMfaAction()));
            }}
            className={buttonClasses("secondary", "sm", "w-fit")}
          >
            <ShieldOff className="size-4" /> {pending ? "Desativando..." : "Desativar"}
          </button>
        )}
      </div>
    );
  }

  if (enroll?.factorId) return <EnrollConfirm initial={enroll} onCancel={() => setEnroll(null)} />;

  return (
    <div className="grid gap-3">
      <p className="text-sm text-ink-soft">
        Além da senha, o login pede um código de 6 números do app autenticador no celular (Google Authenticator, Microsoft Authenticator, 1Password ou similar).
      </p>
      {startError && <Alert>{startError}</Alert>}
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await startMfaEnrollAction();
            if (res.error) setStartError(res.error);
            else setEnroll(res);
          })
        }
        className={buttonClasses("primary", "sm", "w-fit")}
      >
        <ShieldCheck className="size-4" /> {pending ? "Preparando..." : "Ativar verificação em duas etapas"}
      </button>
    </div>
  );
}

function EnrollConfirm({ initial, onCancel }: { initial: EnrollState; onCancel: () => void }) {
  const [state, action] = useActionState<EnrollState, FormData>(confirmMfaEnrollAction, initial);
  if (state.ok) return <Alert tone="success">{state.message}</Alert>;
  return (
    <form action={action} className="grid gap-4" noValidate>
      <ol className="grid gap-1 text-sm text-ink-soft">
        <li>1. No app autenticador, adicione uma conta lendo o QR code.</li>
        <li>2. Digite o código de 6 números que aparecer.</li>
      </ol>
      {state.qr && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={state.qr} alt="QR code para o app autenticador" className="size-44 rounded-xl bg-white p-2" />
      )}
      {state.secret && (
        <details className="text-sm">
          <summary className="cursor-pointer text-muted">Não consegue ler o QR code? Digite a chave</summary>
          <code className="mt-2 block break-all rounded-lg bg-surface-2 p-2 font-mono text-xs">{state.secret}</code>
        </details>
      )}
      {state.error && <Alert>{state.error}</Alert>}
      <Field label="Código do app" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required errors={state.fieldErrors?.code} />
      <div className="flex flex-wrap gap-2">
        <SubmitButton pendingLabel="Conferindo...">Confirmar e ativar</SubmitButton>
        <button type="button" onClick={onCancel} className={buttonClasses("ghost", "md")}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
