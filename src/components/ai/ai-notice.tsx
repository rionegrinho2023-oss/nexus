import { Sparkles } from "lucide-react";
import Link from "next/link";
import { AI_DAILY_LIMIT } from "@/config/ai";

/** Aviso honesto quando a IA não está configurada: o formulário fica desativado, sem fingir. */
export function AiNotConfigured({ isAdmin }: { isAdmin: boolean }) {
  return (
    <div role="status" className="mb-4 flex gap-3 rounded-2xl border border-brand/30 bg-brand/10 p-4 text-sm">
      <Sparkles className="mt-0.5 size-4 shrink-0 text-brand" />
      <div>
        <p className="font-medium">A IA ainda não está ligada.</p>
        <p className="mt-1 text-ink-soft">
          {isAdmin
            ? "Preencha AI_API_KEY e AI_MODEL (ou AI_PROVIDER=ollama, OLLAMA_URL e AI_MODEL) no .env.local do servidor e reinicie o app. As chaves ficam só no servidor."
            : "O administrador da plataforma precisa configurar a IA. Assim que for ligada, esta tela passa a funcionar."}
        </p>
      </div>
    </div>
  );
}

export function AiUsage({ used, isAdmin }: { used: number; isAdmin: boolean }) {
  const limit = isAdmin ? 200 : AI_DAILY_LIMIT;
  return (
    <p className="text-xs text-muted">
      Uso da IA nas últimas 24 h: <span className="font-medium text-ink">{used}</span> de {limit}
    </p>
  );
}

/** Quem não tem plano ativo vê o aviso e o formulário desativado (o servidor também bloqueia). */
export function AiNeedsPlan() {
  return (
    <div role="status" className="mb-4 flex flex-col items-start gap-3 rounded-2xl border border-brand/30 bg-brand/10 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
      <div className="flex gap-3">
        <Sparkles className="mt-0.5 size-4 shrink-0 text-brand" />
        <p>
          <span className="font-medium">A IA faz parte dos planos PRO e PLUS.</span>{" "}
          <span className="text-ink-soft">Assine para gerar textos e campanhas.</span>
        </p>
      </div>
      <Link href="/assinatura" className="font-medium text-brand hover:underline">
        Ver planos
      </Link>
    </div>
  );
}
