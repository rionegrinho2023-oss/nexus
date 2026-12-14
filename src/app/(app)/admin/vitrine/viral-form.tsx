"use client";

import { useActionState } from "react";
import { Alert, Checkbox, Field, SelectField, SubmitButton, TextArea } from "@/components/ui/form";
import type { FormState } from "@/lib/validation/auth";
import { addViralVideoAction } from "./actions";

export function ViralVideoForm({
  products,
  categories,
}: {
  products: { id: string; name: string; is_published: boolean }[];
  categories: { id: string; name: string }[];
}) {
  const [state, action] = useActionState<FormState, FormData>(addViralVideoAction, {});
  const e = state.fieldErrors ?? {};
  return (
    <form action={action} className="card grid gap-4 p-5" noValidate>
      <h2 className="font-semibold">Adicionar vídeo do TikTok</h2>
      {state.error && <Alert>{state.error}</Alert>}
      {state.ok && <Alert tone="success">{state.message}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label="Link do vídeo no TikTok"
          name="tiktokUrl"
          type="url"
          required
          maxLength={500}
          placeholder="https://www.tiktok.com/@perfil/video/123..."
          hint="Link completo ou curto (vm.tiktok.com). O vídeo aparece pelo player oficial do TikTok; o NEXUS não baixa nem copia o vídeo."
          errors={e.tiktokUrl}
        />
        <Field label="Título na vitrine" name="title" required maxLength={160} placeholder="Ex.: Mini processador que vendeu 10 mil" errors={e.title} />
        <SelectField label="Produto do NEXUS (opcional)" name="productId" defaultValue="" errors={e.productId}>
          <option value="">Nenhum</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
              {p.is_published ? "" : " (rascunho)"}
            </option>
          ))}
        </SelectField>
        <SelectField label="Categoria (opcional)" name="categoryId" defaultValue="" errors={e.categoryId}>
          <option value="">Sem categoria</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </SelectField>
        <Field
          label="Link do produto na loja (opcional)"
          name="shopUrl"
          type="url"
          maxLength={2048}
          placeholder="https://..."
          hint="Página do produto no TikTok Shop ou em outra loja. Os cliques entram no ranking."
          errors={e.shopUrl}
        />
      </div>
      <TextArea label="Por que vale divulgar (opcional)" name="notes" rows={3} maxLength={600} placeholder="Gancho, público, melhor horário..." errors={e.notes} />
      <Checkbox label="Publicar agora" name="isPublished" defaultChecked />
      <SubmitButton className="justify-self-start" pendingLabel="Adicionando...">
        Adicionar à vitrine
      </SubmitButton>
    </form>
  );
}
