import type { Metadata } from "next";
import { Alert } from "@/components/ui/form";
import { PageHeader } from "@/components/app/page-header";
import { listAdminLogs, parsePage } from "@/lib/data/admin";
import { formatDateTime } from "@/lib/utils";
import { Pagination } from "../pagination";

export const metadata: Metadata = { title: "Registro · Admin", robots: { index: false, follow: false } };

const ACTION_LABEL: Record<string, string> = { set_role: "Mudou papel", "credits.adjust": "Ajustou vídeos", insert: "Criou", update: "Editou", delete: "Excluiu" };
const TARGET_LABEL: Record<string, string> = { user: "Usuário", products: "Produto", categories: "Categoria", videos: "Vídeo", promo_materials: "Material" };

function describe(action: string, details: unknown) {
  if (action === "set_role" && details && typeof details === "object") {
    const d = details as { from?: string; to?: string };
    return `${d.from ?? "?"} → ${d.to ?? "?"}`;
  }
  if (action === "credits.adjust" && details && typeof details === "object") {
    const d = details as { amount?: number; reason?: string; balance_after?: number };
    return `${(d.amount ?? 0) > 0 ? "+" : ""}${d.amount ?? "?"} · ${d.reason ?? ""} · saldo ${d.balance_after ?? "?"}`;
  }
  if (details && typeof details === "object") {
    const d = details as { name?: string; changed?: string[] };
    return [d.name, d.changed?.length ? `campos: ${d.changed.join(", ")}` : null].filter(Boolean).join(" · ");
  }
  return "";
}

export default async function AdminLogsPage({ searchParams }: PageProps<"/admin/logs">) {
  const page = parsePage((await searchParams).pagina);
  const { logs, hasMore, failed } = await listAdminLogs(page);

  return (
    <>
      <PageHeader title="Registro de ações" description="Toda ação administrativa fica gravada aqui e não pode ser apagada pelo painel." />
      {failed && <Alert>Não foi possível carregar o registro.</Alert>}
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-line text-xs uppercase tracking-wider text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">Quando</th>
              <th scope="col" className="px-4 py-3 font-medium">Ação</th>
              <th scope="col" className="px-4 py-3 font-medium">Alvo</th>
              <th scope="col" className="px-4 py-3 font-medium">Detalhe</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="whitespace-nowrap px-4 py-3 text-muted">{formatDateTime(l.created_at)}</td>
                <td className="px-4 py-3">{ACTION_LABEL[l.action] ?? l.action}</td>
                <td className="px-4 py-3 font-mono text-xs text-muted">{l.target_type ? `${TARGET_LABEL[l.target_type] ?? l.target_type} ${String(l.target_id ?? "").slice(0, 8)}` : "—"}</td>
                <td className="px-4 py-3">{describe(l.action, l.details)}</td>
              </tr>
            ))}
            {!logs.length && !failed && (
              <tr>
                <td colSpan={4} className="px-4 py-10 text-center text-muted">Nenhuma ação registrada.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pagination basePath="/admin/logs" page={page} hasMore={hasMore} />
    </>
  );
}
