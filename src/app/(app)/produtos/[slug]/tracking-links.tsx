"use client";

import { useActionState, useTransition } from "react";
import { MousePointerClick } from "lucide-react";
import { Alert, Field, SubmitButton } from "@/components/ui/form";
import { CopyButton } from "@/components/catalog/copy-button";
import type { TrackingLinkRow } from "@/lib/data/tracking";
import type { FormState } from "@/lib/validation/auth";
import { createTrackingLinkAction, setTrackingLinkActiveAction } from "./tracking-actions";

export function TrackingLinks({ productId, hasAffiliateLink, links }: { productId: string; hasAffiliateLink: boolean; links: TrackingLinkRow[] }) {
  const [state, action] = useActionState<FormState, FormData>(createTrackingLinkAction.bind(null, productId), {});
  return (
    <div className="grid gap-4">
      <div>
        <h2 id="links-rastreaveis" className="font-semibold">
          Links rastreáveis
        </h2>
        <p className="mt-1 text-sm text-muted">
          Divulgue este link no lugar do seu link de afiliado. O NEXUS conta os cliques (sem guardar dados de quem clica) e leva a pessoa para o seu link.
        </p>
      </div>

      {hasAffiliateLink ? (
        <form action={action} className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end" noValidate>
          <div className="sm:col-span-2">
            {state.error && <Alert>{state.error}</Alert>}
            {state.ok && <Alert tone="success">{state.message}</Alert>}
          </div>
          <Field label="Nome do link (opcional)" name="label" maxLength={80} placeholder="Ex.: Instagram bio" errors={state.fieldErrors?.label} />
          <SubmitButton pendingLabel="Criando...">Criar link</SubmitButton>
        </form>
      ) : (
        <p className="text-sm text-amber-200">Salve seu link de afiliado acima para criar links rastreáveis.</p>
      )}

      {links.length > 0 && (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {links.map((l) => (
            <LinkRow key={l.id} link={l} />
          ))}
        </ul>
      )}
    </div>
  );
}

function LinkRow({ link }: { link: TrackingLinkRow }) {
  const [pending, start] = useTransition();
  return (
    <li className="flex flex-wrap items-center gap-3 p-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{link.label || "Sem nome"}</p>
        <p className="truncate font-mono text-xs text-muted">{link.url}</p>
      </div>
      <span className="inline-flex items-center gap-1 text-sm" title="Cliques contados">
        <MousePointerClick className="size-4 text-brand" /> {link.clicks.toLocaleString("pt-BR")}
      </span>
      {link.is_active && <CopyButton value={link.url} label="Copiar" />}
      <button
        type="button"
        disabled={pending}
        onClick={() => start(async () => void (await setTrackingLinkActiveAction(link.id, !link.is_active)))}
        className="h-9 rounded-full px-3 text-sm text-muted hover:bg-white/5 hover:text-ink disabled:opacity-50"
      >
        {pending ? "..." : link.is_active ? "Pausar" : "Reativar"}
      </button>
    </li>
  );
}
