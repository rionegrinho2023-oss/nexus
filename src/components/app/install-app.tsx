"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Check, Download, Smartphone } from "lucide-react";
import { Button } from "@/components/ui";

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

function subscribeStandalone(cb: () => void) {
  const mq = window.matchMedia("(display-mode: standalone)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
const getStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

/**
 * Cartão "Instalar no celular". O botão só aparece quando o navegador oferece a instalação
 * (Chrome/Edge no Android e no computador); no iPhone mostra o passo a passo do Safari.
 */
export function InstallApp() {
  const standalone = useSyncExternalStore(subscribeStandalone, getStandalone, () => false);
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (standalone || installed) {
    return (
      <p className="flex items-center gap-2 text-sm text-ink-soft">
        <Check className="size-4 text-brand" /> O NEXUS já está instalado neste aparelho.
      </p>
    );
  }

  return (
    <div className="grid gap-4 text-sm">
      {prompt && (
        <Button
          type="button"
          size="sm"
          className="w-fit"
          onClick={async () => {
            await prompt.prompt();
            await prompt.userChoice;
            setPrompt(null);
          }}
        >
          <Download className="size-4" /> Instalar o NEXUS
        </Button>
      )}
      <ul className="grid gap-2 text-muted">
        <li className="flex gap-2">
          <Smartphone className="mt-0.5 size-4 shrink-0 text-brand" />
          <span>
            <strong className="text-ink">Android (Chrome):</strong> menu ⋮ → <em>Instalar app</em>.
          </span>
        </li>
        <li className="flex gap-2">
          <Smartphone className="mt-0.5 size-4 shrink-0 text-brand" />
          <span>
            <strong className="text-ink">iPhone (Safari):</strong> botão Compartilhar → <em>Adicionar à Tela de Início</em>.
          </span>
        </li>
      </ul>
    </div>
  );
}
