"use client";

import { useActionState, useState } from "react";
import { Film } from "lucide-react";
import { Alert, Field, SelectField, SubmitButton, TextArea } from "@/components/ui/form";
import { defaultVideoPrompt } from "@/lib/video/rules";
import { startVideoAction, type VideoState } from "./actions";

type Option = { id: string; name: string; image_url: string | null };

export function VideoForm({ products, disabled, defaultProductId }: { products: Option[]; disabled: boolean; defaultProductId?: string }) {
  const [state, action] = useActionState<VideoState, FormData>(startVideoAction, {});
  const [productId, setProductId] = useState(defaultProductId ?? "");
  const product = products.find((p) => p.id === productId);
  const [prompt, setPrompt] = useState(defaultVideoPrompt(product?.name));
  const e = state.fieldErrors ?? {};

  return (
    <form action={action} className="card grid h-fit gap-4 p-5" noValidate>
      <fieldset disabled={disabled} className="grid gap-4 disabled:opacity-60">
        <SelectField
          label="Produto do marketplace"
          name="productId"
          value={productId}
          onChange={(ev) => {
            const next = ev.target.value;
            setProductId(next);
            setPrompt(defaultVideoPrompt(products.find((p) => p.id === next)?.name));
          }}
          errors={e.productId}
        >
          <option value="">Nenhum (vou colar o link da imagem)</option>
          {products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
              {p.image_url ? "" : " (sem foto)"}
            </option>
          ))}
        </SelectField>
        {product?.image_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={product.image_url} alt={`Foto de ${product.name}`} className="h-40 w-full rounded-xl bg-surface-2 object-contain" />
        )}
        <Field
          label={product?.image_url ? "Outra imagem (opcional)" : "Link da imagem"}
          name="imageUrl"
          type="url"
          inputMode="url"
          maxLength={2000}
          placeholder="https://..."
          hint="JPG ou PNG com pelo menos 300 px. A IA anima a partir desta foto."
          errors={e.imageUrl}
        />
        <TextArea
          label="Como deve ser o vídeo"
          name="prompt"
          rows={4}
          maxLength={1000}
          value={prompt}
          onChange={(ev) => setPrompt(ev.target.value)}
          hint="Descreva o movimento da câmera, o ambiente e o clima. Evite pedir textos dentro do vídeo."
          errors={e.prompt}
        />
        <SelectField label="Duração" name="duration" defaultValue="5" errors={e.duration}>
          <option value="5">5 segundos</option>
          <option value="10">10 segundos</option>
        </SelectField>
        {state.error && <Alert>{state.error}</Alert>}
        {state.ok && <Alert tone="success">Vídeo em produção. Ele aparece na lista quando ficar pronto (leva alguns minutos).</Alert>}
        <SubmitButton pendingLabel="Enviando...">
          <Film className="size-4" /> Gerar vídeo (usa 1 vídeo do saldo)
        </SubmitButton>
      </fieldset>
    </form>
  );
}
