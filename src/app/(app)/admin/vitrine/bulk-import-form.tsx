"use client";

import { useActionState } from "react";
import { Alert, SubmitButton, TextArea } from "@/components/ui/form";
import { MAX_BULK_LINKS } from "@/lib/viral/tiktok";
import { importViralVideosAction, type BulkImportState } from "./actions";

function LinkList({ title, links, tone }: { title: string; links: string[]; tone: string }) {
  if (!links.length) return null;
  return (
    <details className="text-sm">
      <summary className={`cursor-pointer ${tone}`}>
        {title} ({links.length})
      </summary>
      <ul className="mt-1 grid gap-0.5 break-all pl-4 text-xs text-muted">
        {links.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
    </details>
  );
}

export function BulkImportForm() {
  const [state, action] = useActionState<BulkImportState, FormData>(importViralVideosAction, {});
  const s = state.summary;
  return (
    <form action={action} className="card grid gap-4 p-5" noValidate>
      <div>
        <h2 className="font-semibold">Colar vários links do TikTok</h2>
        <p className="mt-1 text-sm text-muted">
          Um link por linha, até {MAX_BULK_LINKS}. O título, o @ e a capa vêm do próprio TikTok. Cada vídeo entra como rascunho e já vira um produto rascunho no marketplace, com preço e comissão em branco para você preencher.
        </p>
      </div>
      {state.error && <Alert>{state.error}</Alert>}
      {state.message && <Alert tone={state.ok ? "success" : "info"}>{state.message}</Alert>}
      <TextArea
        label="Links dos vídeos"
        name="links"
        rows={6}
        maxLength={20000}
        placeholder={"https://www.tiktok.com/@perfil/video/123...\nhttps://vm.tiktok.com/ZM..."}
        errors={state.fieldErrors?.links}
      />
      {s && (
        <div className="grid gap-1">
          <LinkList title="Criados como rascunho" links={s.created} tone="text-success" />
          <LinkList title="Já estavam na vitrine" links={s.duplicates} tone="text-ink-soft" />
          <LinkList title="Links inválidos" links={s.invalid} tone="text-danger" />
          <LinkList title="Sem resposta do TikTok (vídeo privado, removido ou fora do ar)" links={s.failed} tone="text-danger" />
        </div>
      )}
      <SubmitButton className="justify-self-start" pendingLabel="Buscando no TikTok...">
        Adicionar todos
      </SubmitButton>
    </form>
  );
}
