import type { Metadata } from "next";
import { Alert } from "@/components/ui/form";
import { PageHeader } from "@/components/app/page-header";
import { listUsersForAdmin, parsePage } from "@/lib/data/admin";
import { formatDate } from "@/lib/utils";
import { Pagination } from "../pagination";
import { CreditControl } from "./credit-control";
import { RoleControl } from "./role-control";

export const metadata: Metadata = { title: "Usuários · Admin", robots: { index: false, follow: false } };

export default async function AdminUsersPage({ searchParams }: PageProps<"/admin/usuarios">) {
  const page = parsePage((await searchParams).pagina);
  const { users, hasMore, failed, currentAdminId } = await listUsersForAdmin(page);

  return (
    <>
      <PageHeader title="Usuários" description="Contas cadastradas, plano, créditos e papel de acesso." />
      {failed && <Alert>Não foi possível carregar os usuários.</Alert>}
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-line text-xs uppercase tracking-wider text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">Usuário</th>
              <th scope="col" className="px-4 py-3 font-medium">Plano</th>
              <th scope="col" className="px-4 py-3 font-medium">Créditos</th>
              <th scope="col" className="px-4 py-3 font-medium">Cadastro</th>
              <th scope="col" className="px-4 py-3 font-medium">Papel</th>
              <th scope="col" className="px-4 py-3 font-medium"><span className="sr-only">Ações</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3">
                  <p className="font-medium">{u.full_name || "Sem nome"}</p>
                  <p className="text-xs text-muted">{u.email}</p>
                </td>
                <td className="px-4 py-3">{u.plan_id ? `${u.plan_id.toUpperCase()} · ${u.subscription_status}` : <span className="text-muted">Sem plano</span>}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    {u.credits}
                    <CreditControl userId={u.id} email={u.email} />
                  </div>
                </td>
                <td className="px-4 py-3 text-muted">{formatDate(u.created_at)}</td>
                <td className="px-4 py-3">
                  <span className={u.role === "admin" ? "rounded-full bg-brand/15 px-2 py-0.5 text-xs font-semibold text-brand-300" : "text-xs text-muted"}>
                    {u.role === "admin" ? "Admin" : "Usuário"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <RoleControl userId={u.id} email={u.email} role={u.role} isSelf={u.id === currentAdminId} />
                </td>
              </tr>
            ))}
            {!users.length && !failed && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-muted">Nenhum usuário nesta página.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pagination basePath="/admin/usuarios" page={page} hasMore={hasMore} />
    </>
  );
}
