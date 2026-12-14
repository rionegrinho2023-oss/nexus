"use client";

import { useActionState, useEffect, useRef } from "react";
import { Trash2 } from "lucide-react";
import { Alert, Checkbox, Field, SelectField, SubmitButton, TextArea } from "@/components/ui/form";
import { ConfirmButton } from "@/components/app/confirm-button";
import type { FormState } from "@/lib/validation/auth";
import { addMaterialAction, addVideoAction, deleteMediaAction } from "../../catalog-actions";

function useResetOnSuccess(state: FormState) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  return ref;
}

export function VideoForm({ productId }: { productId: string }) {
  const [state, action] = useActionState<FormState, FormData>(addVideoAction.bind(null, productId), {});
  const ref = useResetOnSuccess(state);
  const e = state.fieldErrors ?? {};
  return (
    <form ref={ref} action={action} className="grid gap-3" noValidate>
      {state.error && <Alert>{state.error}</Alert>}
      {state.ok && <Alert tone="success">{state.message}</Alert>}
      <Field label="Título" name="title" required maxLength={160} errors={e.title} />
      <Field label="Link do vídeo (https)" name="videoUrl" type="url" placeholder="https://..." hint="YouTube, Google Drive, CDN ou outro link público." errors={e.videoUrl} />
      <Field label="Capa (link https, opcional)" name="thumbnailUrl" type="url" placeholder="https://..." errors={e.thumbnailUrl} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Duração" name="durationSeconds" placeholder="1:30" errors={e.durationSeconds} />
        <SelectField label="Formato" name="format" defaultValue="">
          <option value="">Não informado</option>
          <option value="vertical">Vertical 9:16</option>
          <option value="horizontal">Horizontal 16:9</option>
          <option value="quadrado">Quadrado 1:1</option>
        </SelectField>
        <Field label="Estilo" name="style" maxLength={40} placeholder="Review, unboxing..." errors={e.style} />
      </div>
      <TextArea label="Descrição (opcional)" name="description" rows={2} maxLength={2000} errors={e.description} />
      <Checkbox label="Permitir download" name="isDownloadable" hint="Mostra o botão Baixar para os afiliados." />
      <SubmitButton className="sm:w-fit" pendingLabel="Adicionando...">
        Adicionar vídeo
      </SubmitButton>
    </form>
  );
}

export function MaterialForm({ productId }: { productId: string }) {
  const [state, action] = useActionState<FormState, FormData>(addMaterialAction.bind(null, productId), {});
  const ref = useResetOnSuccess(state);
  const e = state.fieldErrors ?? {};
  return (
    <form ref={ref} action={action} className="grid gap-3" noValidate>
      {state.error && <Alert>{state.error}</Alert>}
      {state.ok && <Alert tone="success">{state.message}</Alert>}
      <Field label="Título" name="title" required maxLength={160} errors={e.title} />
      <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
        <SelectField label="Tipo" name="kind" defaultValue="imagem" errors={e.kind}>
          <option value="imagem">Imagem</option>
          <option value="texto">Texto</option>
          <option value="pdf">PDF</option>
          <option value="outro">Outro</option>
        </SelectField>
        <Field label="Link do arquivo (https)" name="fileUrl" type="url" placeholder="https://..." errors={e.fileUrl} />
      </div>
      <Checkbox label="Permitir download" name="isDownloadable" />
      <SubmitButton className="sm:w-fit" pendingLabel="Adicionando...">
        Adicionar material
      </SubmitButton>
    </form>
  );
}

export function DeleteMediaButton({ kind, id, title }: { kind: "video" | "material"; id: string; title: string }) {
  return (
    <ConfirmButton
      trigger={<Trash2 className="size-4" />}
      triggerLabel={`Excluir ${title}`}
      triggerClassName="grid size-9 place-items-center rounded-lg text-muted hover:bg-danger/10 hover:text-danger"
      title={kind === "video" ? "Excluir vídeo?" : "Excluir material?"}
      description={
        <>
          <strong className="text-ink">{title}</strong> deixa de aparecer para os afiliados.
        </>
      }
      confirmLabel="Excluir"
      onConfirm={() => deleteMediaAction(kind, id)}
    />
  );
}
