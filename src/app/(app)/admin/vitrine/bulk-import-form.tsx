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
        <h2 className="font-semibold">Colar links do TikTok</h2>
        <p className="mt-1 text-sm text-muted">
          Cole o link do vídeo e, na linha de baixo, o link do produto no TikTok Shop (em “Compartilhar” no produto). Até {MAX_BULK_LINKS} vídeos.
          Com o link do produto, o vídeo e o produto já vão publicados para o marketplace. Sem ele, ficam em rascunho.
        </p>
      </div>
      {state.error && <Alert>{state.error}</Alert>}
      {state.message && <Alert tone={state.ok ? "success" : "info"}>{state.message}</Alert>}
      <TextArea
        label="Links dos vídeos"
        name="links"
        rows={8}
        maxLength={40000}
        placeholder={"https://www.tiktok.com/@perfil/video/123...\nhttps://vm.tiktok.com/ZM... (link do produto)\n\nhttps://vm.tiktok.com/ZM... (outro vídeo)\nhttps://vm.tiktok.com/ZM... (produto dele)"}
        errors={state.fieldErrors?.links}
      />
      {s && (
        <div className="grid gap-1">
          <LinkList title="Vídeos novos" links={s.created} tone="text-success" />
          <LinkList title="Já estavam na vitrine" links={s.duplicates} tone="text-ink-soft" />
          <LinkList title="Links inválidos" links={s.invalid} tone="text-danger" />
          <LinkList title="Sem resposta do TikTok (vídeo privado, removido ou fora do ar)" links={s.failed} tone="text-danger" />
        </div>
      )}
      <SubmitButton className="justify-self-start" pendingLabel="Buscando no TikTok...">
        Importar e publicar
      </SubmitButton>
    </form>
  );
}
