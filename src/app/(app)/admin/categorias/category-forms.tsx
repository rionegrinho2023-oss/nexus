"use client";

import { useActionState, useEffect, useRef } from "react";
import { Trash2 } from "lucide-react";
import { Alert, Field, SubmitButton } from "@/components/ui/form";
import { ConfirmButton } from "@/components/app/confirm-button";
import type { FormState } from "@/lib/validation/auth";
import { deleteCategoryAction, saveCategoryAction } from "../catalog-actions";

type Category = { id: string; name: string; slug: string; sort_order: number; products: number };

export function CategoryForm({ category }: { category?: Category }) {
  const [state, action] = useActionState<FormState, FormData>(saveCategoryAction.bind(null, category?.id ?? null), {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok && !category) ref.current?.reset();
  }, [state, category]);
  const e = state.fieldErrors ?? {};
  return (
    <form ref={ref} action={action} className="grid gap-3" noValidate>
      {state.error && <Alert>{state.error}</Alert>}
      {state.ok && <Alert tone="success">{state.message}</Alert>}
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_7rem]">
        <Field label="Nome" name="name" defaultValue={category?.name} required maxLength={80} errors={e.name} />
        <Field label="Endereço (slug)" name="slug" defaultValue={category?.slug} maxLength={80} hint={category ? undefined : "Vazio = gera pelo nome."} errors={e.slug} />
        <Field label="Ordem" name="sortOrder" type="number" min={0} max={9999} defaultValue={category?.sort_order ?? 0} errors={e.sortOrder} />
      </div>
      <SubmitButton className="sm:w-fit" pendingLabel="Salvando...">
        {category ? "Salvar" : "Criar categoria"}
      </SubmitButton>
    </form>
  );
}

export function DeleteCategoryButton({ category }: { category: Category }) {
  return (
    <ConfirmButton
      trigger={<Trash2 className="size-4" />}
      triggerLabel={`Excluir categoria ${category.name}`}
      triggerClassName="grid size-9 place-items-center rounded-lg text-muted hover:bg-danger/10 hover:text-danger"
      title="Excluir categoria?"
      description={
        <>
          <strong className="text-ink">{category.name}</strong> será apagada.
          {category.products > 0 && ` ${category.products} produto(s) ficarão sem categoria, mas não serão apagados.`}
        </>
      }
      confirmLabel="Excluir"
      onConfirm={() => deleteCategoryAction(category.id)}
    />
  );
}
