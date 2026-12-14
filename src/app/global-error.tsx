"use client";

/**
 * Último recurso: substitui o layout raiz quando ele mesmo falha.
 * Usa estilos inline porque o CSS do app pode não ter carregado.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="pt-BR">
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeItems: "center", background: "#080808", color: "#f5f5f5", fontFamily: "system-ui, sans-serif", padding: 24 }}>
        <div role="alert" style={{ maxWidth: 360, textAlign: "center" }}>
          <h1 style={{ fontSize: 20 }}>O NEXUS encontrou um erro</h1>
          <p style={{ color: "#a3a3a3", fontSize: 14, lineHeight: 1.5 }}>Recarregue a página. Se continuar, avise o suporte informando o código abaixo.</p>
          {error.digest && <p style={{ color: "#a3a3a3", fontSize: 12, fontFamily: "monospace" }}>Código: {error.digest}</p>}
          <button
            type="button"
            onClick={reset}
            style={{ marginTop: 16, background: "#FF6038", color: "#fff", border: 0, borderRadius: 999, padding: "12px 22px", fontWeight: 600, cursor: "pointer" }}
          >
            Tentar de novo
          </button>
        </div>
      </body>
    </html>
  );
}
