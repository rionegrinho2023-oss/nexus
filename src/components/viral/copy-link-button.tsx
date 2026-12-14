"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { buttonClasses } from "@/components/ui";

export function CopyLinkButton({ value, label = "Copiar link do vídeo" }: { value: string; label?: string }) {
  const [state, setState] = useState<"idle" | "ok" | "error">("idle");
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setState("ok");
        } catch {
          setState("error");
        }
        setTimeout(() => setState("idle"), 2000);
      }}
      className={buttonClasses("ghost", "sm")}
    >
      {state === "ok" ? <Check className="size-4" /> : <Copy className="size-4" />}
      {state === "ok" ? "Copiado" : state === "error" ? "Não foi possível copiar" : label}
    </button>
  );
}
