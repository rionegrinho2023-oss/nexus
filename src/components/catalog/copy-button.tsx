"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { buttonClasses } from "@/components/ui";

export function CopyButton({ value, label = "Copiar" }: { value: string; label?: string }) {
  const [state, setState] = useState<"idle" | "ok" | "fail">("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setState("ok");
    } catch {
      setState("fail");
    }
    setTimeout(() => setState("idle"), 2000);
  };
  return (
    <button type="button" onClick={copy} className={buttonClasses("secondary", "sm")} aria-live="polite">
      {state === "ok" ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}
      {state === "ok" ? "Copiado" : state === "fail" ? "Não deu, copie manualmente" : label}
    </button>
  );
}
