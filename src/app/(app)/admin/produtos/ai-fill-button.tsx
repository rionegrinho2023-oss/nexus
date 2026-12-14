"use client";

import { useState, useTransition, type RefObject } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { buttonClasses } from "@/components/ui";
import { generateProductCopyAction } from "./ai-actions";

function field(form: HTMLFormElement, name: string) {
  return form.elements.namedItem(name) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null;
}

/** Preenche nome e descrição com IA a partir do que já está no formulário. */
export function AiFillButton({ formRef, enabled }: { formRef: RefObject<HTMLFormElement | null>; enabled: boolean }) {
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string }>();

  const run = () => {
    const form = formRef.current;
    if (!form) return;
    const get = (n: string) => field(form, n)?.value ?? "";
    setMessage(undefined);
    start(async () => {
      const res = await generateProductCopyAction({
        name: get("name"),
        platform: get("platform"),
        productType: get("productType"),
        price: get("price"),
        notes: get("description"),
      });
      if (res.error || !res.name) {
        setMessage({ tone: "error", text: res.error ?? "Não foi possível gerar." });
        return;
      }
      const name = field(form, "name");
      const description = field(form, "description");
      if (name) name.value = res.name;
      if (description) description.value = res.description ?? "";
      setMessage({ tone: "ok", text: "Nome e descrição preenchidos. Revise e clique em Salvar." });
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-brand/25 bg-brand/5 p-3">
      <button type="button" onClick={run} disabled={!enabled || pending} className={buttonClasses("secondary", "sm")}>
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4 text-brand" />}
        {pending ? "Gerando..." : "Gerar nome e descrição com IA"}
      </button>
      <p className={message?.tone === "error" ? "text-sm text-danger" : "text-sm text-muted"} aria-live="polite">
        {message?.text ??
          (enabled
            ? "Preencha o nome (e, se quiser, anotações na descrição). A IA usa só o que estiver no formulário."
            : "A IA não está configurada (AI_API_KEY e AI_MODEL no servidor).")}
      </p>
    </div>
  );
}
