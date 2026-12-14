"use client";

import { RotateCcw, TriangleAlert } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui";

/**
 * Tela de erro reutilizável. Mostra só uma mensagem amigável e o código de referência
 * (digest) gerado pelo servidor; detalhes técnicos ficam apenas nos logs.
 */
export function ErrorPanel({ digest, onRetry }: { digest?: string; onRetry: () => void }) {
  return (
    <div role="alert" className="card mx-auto mt-10 max-w-md p-8 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-brand/15 text-brand">
        <TriangleAlert className="size-7" />
      </span>
      <h1 className="mt-5 text-xl font-bold">Algo deu errado</h1>
      <p className="mt-2 text-sm text-muted">
        Não foi possível carregar esta página agora. Tente de novo; se continuar, avise o suporte informando o código abaixo.
      </p>
      {digest && <p className="mt-3 font-mono text-xs text-muted">Código: {digest}</p>}
      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
        <Button type="button" onClick={onRetry}>
          <RotateCcw className="size-4" /> Tentar de novo
        </Button>
        <ButtonLink href="/dashboard" variant="secondary">
          Ir para o painel
        </ButtonLink>
      </div>
    </div>
  );
}
