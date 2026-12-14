"use client";

import { useActionState, useState, useTransition } from "react";
import { FileJson, Plus, Trash2 } from "lucide-react";
import { buttonClasses } from "@/components/ui";
import { Alert, SubmitButton, TextArea } from "@/components/ui/form";
import { MAX_BULK_LINKS } from "@/lib/viral/tiktok";
import { MAX_IMPORT_JSON_BYTES, MAX_IMPORT_JSON_ITEMS, parseImportJson } from "@/lib/viral/import-json";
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

function Summary({ state }: { state: BulkImportState }) {
  const s = state.summary;
  return (
    <>
      {state.error && <Alert>{state.error}</Alert>}
      {state.message && <Alert tone={state.ok ? "success" : "info"}>{state.message}</Alert>}
      {s && (
        <div className="grid gap-1">
          <LinkList title="Vídeos novos" links={s.created} tone="text-success" />
          <LinkList title="Já estavam na vitrine" links={s.duplicates} tone="text-ink-soft" />
          <LinkList title="Não entraram (link inválido ou dado errado)" links={s.invalid} tone="text-danger" />
          <LinkList title="Sem resposta do TikTok (vídeo privado, removido ou fora do ar)" links={s.failed} tone="text-danger" />
        </div>
      )}
    </>
  );
}

const input =
  "h-10 w-full rounded-lg border border-line-strong bg-black/40 px-3 text-sm text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/30";

/** Uma linha por vídeo: link do vídeo, link do produto, nome e preço. */
function RowsForm() {
  const [state, action] = useActionState<BulkImportState, FormData>(importViralVideosAction, {});
  const [rows, setRows] = useState<number[]>([0, 1, 2]);
  const [next, setNext] = useState(3);
  return (
    <form action={action} className="grid gap-3" noValidate>
      <Summary state={state} />
      <div className="hidden gap-2 text-xs font-medium text-muted md:grid md:grid-cols-[1.3fr_1.3fr_1.2fr_0.6fr_auto]">
        <span>Link do vídeo</span>
        <span>Link do produto no TikTok Shop</span>
        <span>Nome do produto</span>
        <span>Preço (R$)</span>
        <span className="w-9" />
      </div>
      {rows.map((key, i) => (
        <div key={key} className="grid gap-2 rounded-xl border border-line p-2 md:grid-cols-[1.3fr_1.3fr_1.2fr_0.6fr_auto] md:border-0 md:p-0">
          <input name="video" aria-label={`Link do vídeo ${i + 1}`} placeholder="https://vm.tiktok.com/... (vídeo)" maxLength={2048} className={input} />
          <input name="product" aria-label={`Link do produto ${i + 1}`} placeholder="https://vm.tiktok.com/... (produto)" maxLength={2048} className={input} />
          <input name="name" aria-label={`Nome do produto ${i + 1}`} placeholder="Nome (vazio = legenda do vídeo)" maxLength={160} className={input} />
          <input name="price" aria-label={`Preço ${i + 1}`} placeholder="49,90" inputMode="decimal" maxLength={20} className={input} />
          <button
            type="button"
            onClick={() => setRows((r) => (r.length > 1 ? r.filter((k) => k !== key) : r))}
            aria-label={`Remover linha ${i + 1}`}
            className="grid size-9 place-items-center justify-self-end rounded-lg text-muted hover:bg-white/5 hover:text-ink"
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        {rows.length < MAX_BULK_LINKS && (
          <button
            type="button"
            onClick={() => {
              setRows((r) => [...r, next]);
              setNext((n) => n + 1);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-line-strong px-3 py-2 text-sm hover:border-brand"
          >
            <Plus className="size-4" /> Mais uma linha
          </button>
        )}
        <SubmitButton className="w-auto" pendingLabel="Buscando no TikTok...">
          Importar e publicar
        </SubmitButton>
      </div>
    </form>
  );
}

/** Colar vários links de uma vez: vídeo e, na linha de baixo, o produto. */
function PasteForm() {
  const [state, action] = useActionState<BulkImportState, FormData>(importViralVideosAction, {});
  return (
    <form action={action} className="grid gap-3" noValidate>
      <Summary state={state} />
      <TextArea
        label="Links (vídeo e, embaixo, o produto)"
        name="links"
        rows={8}
        maxLength={40000}
        placeholder={"https://vm.tiktok.com/... (vídeo)\nhttps://vm.tiktok.com/... (produto)\n\nhttps://vm.tiktok.com/... (outro vídeo)\nhttps://vm.tiktok.com/... (produto dele)"}
        errors={state.fieldErrors?.links}
      />
      <SubmitButton className="justify-self-start" pendingLabel="Buscando no TikTok...">
        Importar e publicar
      </SubmitButton>
    </form>
  );
}

/**
 * Arquivo (ou texto) JSON: lista de links ou de objetos { video, shop/produto, nome, preco }.
 * O navegador lê o arquivo e manda em lotes de MAX_BULK_LINKS, um depois do outro, somando o resumo.
 */
function JsonForm() {
  const [state, setState] = useState<BulkImportState>({});
  const [progress, setProgress] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(form: HTMLFormElement) {
    startTransition(async () => {
      setState({});
      const data = new FormData(form);
      const file = data.get("jsonFile");
      let text = String(data.get("json") ?? "").trim();
      if (file instanceof File && file.size > 0) {
        if (file.size > MAX_IMPORT_JSON_BYTES) return setState({ error: `Arquivo muito grande (máx. ${MAX_IMPORT_JSON_BYTES / 1000} KB).` });
        text = (await file.text()).trim();
      }
      if (!text) return setState({ error: "Escolha o arquivo JSON ou cole o conteúdo dele." });
      const parsed = parseImportJson(text);
      if ("error" in parsed) return setState({ error: parsed.error });

      const total: NonNullable<BulkImportState["summary"]> = { created: [], duplicates: [], invalid: [...parsed.skipped], failed: [] };
      const messages: string[] = [];
      const chunks: (typeof parsed.rows)[] = [];
      for (let i = 0; i < parsed.rows.length; i += MAX_BULK_LINKS) chunks.push(parsed.rows.slice(i, i + MAX_BULK_LINKS));
      let stopped = "";
      for (const [i, chunk] of chunks.entries()) {
        setProgress(chunks.length > 1 ? `Lote ${i + 1} de ${chunks.length}...` : "Buscando no TikTok...");
        const fd = new FormData();
        fd.set("json", JSON.stringify(chunk));
        let res: BulkImportState;
        try {
          res = await importViralVideosAction({}, fd);
        } catch {
          stopped = `O lote ${i + 1} não terminou. Envie o arquivo de novo: o que já entrou aparece como "já estava na vitrine".`;
          break;
        }
        if (res.summary) {
          total.created.push(...res.summary.created);
          total.duplicates.push(...res.summary.duplicates);
          total.invalid.push(...res.summary.invalid);
          total.failed.push(...res.summary.failed);
        }
        if (res.message) messages.push(res.message);
        if (res.error && !res.summary) {
          stopped = chunks.length > 1 ? `Lote ${i + 1}: ${res.error}` : res.error;
          break;
        }
      }
      setProgress("");
      const head = `${total.created.length} vídeo(s) novo(s) de ${parsed.rows.length + parsed.skipped.length} no arquivo.`;
      setState({
        ok: !stopped,
        error: stopped || undefined,
        message: [head, ...(chunks.length > 1 ? [] : messages)].join(" "),
        summary: total,
      });
    });
  }

  return (
    <form
      className="grid gap-3"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit(e.currentTarget);
      }}
    >
      <Summary state={state} />
      <label className="grid gap-1.5 text-sm">
        <span className="font-medium text-ink-soft">Arquivo .json</span>
        <input
          type="file"
          name="jsonFile"
          accept=".json,application/json"
          className="text-sm text-muted file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-ink hover:file:bg-white/15"
        />
      </label>
      <TextArea
        label="Ou cole o JSON"
        name="json"
        rows={6}
        maxLength={MAX_IMPORT_JSON_BYTES}
        placeholder={'[\n  { "video": "https://www.tiktok.com/video/123...", "shop": null },\n  { "video": "https://vm.tiktok.com/...", "shop": "https://vm.tiktok.com/...", "nome": "Fone", "preco": "49,90" }\n]'}
      />
      <p className="text-xs text-muted">
        Aceita uma lista de links ou de objetos com <code>video</code> e, se quiser, <code>shop</code> (ou <code>produto</code>), <code>nome</code> e <code>preco</code>. Sem link do
        produto, o vídeo entra como rascunho para você revisar e publicar em lote. Até {MAX_IMPORT_JSON_ITEMS} por arquivo, enviados em lotes de {MAX_BULK_LINKS}.
      </p>
      <button type="submit" disabled={pending} className={buttonClasses("primary", "md", "justify-self-start")}>
        <FileJson className="size-4" /> {pending ? progress || "Lendo o arquivo..." : "Importar JSON"}
      </button>
    </form>
  );
}

export function BulkImportForm() {
  return (
    <section className="card grid gap-4 p-5">
      <div>
        <h2 className="font-semibold">Importar do TikTok</h2>
        <p className="mt-1 text-sm text-muted">
          Cole o link do vídeo e o link do produto (em “Compartilhar” no produto) e digite o nome e o preço que aparecem no TikTok Shop. Título, @ e capa
          do vídeo vêm do próprio TikTok. Com o link do produto, vídeo e produto já vão para o marketplace. Até {MAX_BULK_LINKS} por vez.
        </p>
      </div>
      <RowsForm />
      <details className="rounded-xl border border-line p-3">
        <summary className="cursor-pointer text-sm font-medium text-ink-soft">Colar vários links de uma vez (sem nome e preço)</summary>
        <div className="mt-3">
          <PasteForm />
        </div>
      </details>
      <details className="rounded-xl border border-line p-3">
        <summary className="cursor-pointer text-sm font-medium text-ink-soft">Importar arquivo JSON</summary>
        <div className="mt-3">
          <JsonForm />
        </div>
      </details>
    </section>
  );
}
