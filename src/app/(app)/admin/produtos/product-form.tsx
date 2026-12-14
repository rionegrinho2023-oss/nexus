"use client";

import { useActionState, useRef } from "react";
import { Alert, Checkbox, Field, SelectField, SubmitButton, TextArea } from "@/components/ui/form";
import { centsToInput } from "@/lib/money";
import type { FormState } from "@/lib/validation/auth";
import { PLATFORMS, PRODUCT_TYPES } from "@/lib/validation/catalog";
import type { AdminProduct } from "@/lib/data/admin-catalog";
import { saveProductAction } from "../catalog-actions";
import { AiFillButton } from "./ai-fill-button";

export function ProductForm({ product, categories, aiEnabled = false }: { product?: AdminProduct; categories: { id: string; name: string }[]; aiEnabled?: boolean }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, action] = useActionState<FormState, FormData>(saveProductAction.bind(null, product?.id ?? null), {});
  const e = state.fieldErrors ?? {};
  return (
    <form ref={formRef} action={action} className="grid gap-4" noValidate>
      {state.error && <Alert>{state.error}</Alert>}
      {state.ok && <Alert tone="success">{state.message}</Alert>}
      {Object.keys(e).length > 0 && <Alert>Confira os campos marcados.</Alert>}
      <AiFillButton formRef={formRef} enabled={aiEnabled} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nome" name="name" defaultValue={product?.name} required maxLength={160} errors={e.name} />
        <Field label="Endereço (slug)" name="slug" defaultValue={product?.slug} maxLength={80} hint="Deixe vazio para gerar pelo nome." errors={e.slug} />
        <SelectField label="Categoria" name="categoryId" defaultValue={product?.category_id ?? ""} errors={e.categoryId}>
          <option value="">Sem categoria</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </SelectField>
        <SelectField label="Plataforma" name="platform" defaultValue={product?.source_platform ?? ""} errors={e.platform}>
          <option value="" disabled>
            Escolha
          </option>
          {PLATFORMS.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </SelectField>
        <Field label="Preço (R$)" name="price" inputMode="decimal" defaultValue={product ? centsToInput(product.price_cents) : ""} placeholder="129,90 (em branco se não souber)" errors={e.price} />
        <Field label="Comissão (R$)" name="commission" inputMode="decimal" defaultValue={product ? centsToInput(product.commission_cents) : ""} placeholder="25,00 (em branco se não souber)" errors={e.commission} />
        <SelectField label="Tipo" name="productType" defaultValue={product?.product_type ?? "physical"} errors={e.productType}>
          {Object.entries(PRODUCT_TYPES).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </SelectField>
        <Field label="Imagem (link https)" name="imageUrl" type="url" defaultValue={product?.image_url ?? ""} placeholder="https://..." errors={e.imageUrl} />
        <Field
          className="sm:col-span-2"
          label="Página do programa de afiliados (link https)"
          name="affiliateProgramUrl"
          type="url"
          defaultValue={product?.affiliate_program_url ?? ""}
          placeholder="https://..."
          hint="Onde o afiliado se cadastra para pegar o link dele."
          errors={e.affiliateProgramUrl}
        />
        <TextArea className="sm:col-span-2" label="Descrição" name="description" rows={5} maxLength={5000} defaultValue={product?.description ?? ""} errors={e.description} />
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Checkbox label="Publicado" name="isPublished" defaultChecked={product?.is_published} hint="Aparece no marketplace para os usuários." />
        <Checkbox label="Produto demonstrativo" name="isDemo" defaultChecked={product?.is_demo} hint="Mostra o selo “Dados demonstrativos”." />
      </div>
      <SubmitButton className="sm:w-fit" pendingLabel="Salvando...">
        {product ? "Salvar alterações" : "Criar produto"}
      </SubmitButton>
    </form>
  );
}
