"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { buttonClasses } from "@/components/ui";

/**
 * Botão que abre uma confirmação (<dialog> nativo, acessível) antes de rodar
 * uma ação destrutiva no servidor. Mostra o erro devolvido, se houver.
 */
export function ConfirmButton({
  trigger,
  triggerClassName,
  triggerLabel,
  title,
  description,
  confirmLabel = "Confirmar",
  danger = true,
  onConfirm,
}: {
  trigger: ReactNode;
  triggerClassName?: string;
  triggerLabel: string;
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => Promise<{ error?: string } | void>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();

  return (
    <>
      <button type="button" aria-label={triggerLabel} title={triggerLabel} className={triggerClassName} onClick={() => { setError(undefined); ref.current?.showModal(); }}>
        {trigger}
      </button>
      <dialog
        ref={ref}
        className="m-auto w-[min(92vw,26rem)] rounded-2xl border border-line-strong bg-surface p-6 text-ink backdrop:bg-black/70"
        onClose={() => setError(undefined)}
      >
        <h2 className="text-lg font-bold">{title}</h2>
        <div className="mt-2 text-sm text-muted">{description}</div>
        {error && (
          <p role="alert" className="mt-4 rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-red-200">
            {error}
          </p>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" className={buttonClasses("secondary", "sm")} onClick={() => ref.current?.close()} disabled={pending}>
            Cancelar
          </button>
          <button
            type="button"
            disabled={pending}
            className={buttonClasses("primary", "sm", danger ? "bg-danger shadow-none hover:bg-danger/90" : undefined)}
            onClick={() =>
              start(async () => {
                const res = await onConfirm();
                if (res && res.error) setError(res.error);
                else ref.current?.close();
              })
            }
          >
            {pending && <Loader2 className="size-4 animate-spin" />} {confirmLabel}
          </button>
        </div>
      </dialog>
    </>
  );
}
