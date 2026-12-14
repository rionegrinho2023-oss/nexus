import type { Metadata } from "next";
import Link from "next/link";
import { Alert } from "@/components/ui/form";
import { PageHeader } from "@/components/app/page-header";
import { parsePage } from "@/lib/data/admin";
import { describeDevice, listSecurityEvents, SECURITY_EVENT_LABEL } from "@/lib/data/security";
import { cn, formatDateTime } from "@/lib/utils";
import { Pagination } from "../pagination";

export const metadata: Metadata = { title: "Segurança · Admin", robots: { index: false, follow: false } };

const FILTERS = ["login.failure", "login.blocked", "password.change", "password.reset", "mfa.failure", "mfa.disabled"];
const ALERT_EVENTS = new Set(["login.failure", "login.blocked", "password.change_failed", "mfa.failure", "mfa.disabled"]);

export default async function AdminSecurityPage({ searchParams }: PageProps<"/admin/seguranca">) {
  const sp = await searchParams;
  const page = parsePage(sp.pagina);
  const evento = typeof sp.evento === "string" && sp.evento in SECURITY_EVENT_LABEL ? sp.evento : undefined;
  const { events, hasMore, failed } = await listSecurityEvents(page, evento);

  return (
    <>
      <PageHeader title="Eventos de segurança" description="Logins, senhas erradas, bloqueios por excesso de tentativas, trocas de senha e verificação em duas etapas." />
      <nav aria-label="Filtrar eventos" className="mb-4 flex flex-wrap gap-2 text-xs">
        <Link href="/admin/seguranca" className={cn("rounded-full border border-line px-3 py-1", !evento && "border-brand text-brand")}>
          Todos
        </Link>
        {FILTERS.map((f) => (
          <Link key={f} href={`/admin/seguranca?evento=${f}`} className={cn("rounded-full border border-line px-3 py-1", evento === f && "border-brand text-brand")}>
            {SECURITY_EVENT_LABEL[f]}
          </Link>
        ))}
      </nav>
      {failed && <Alert>Não foi possível carregar os eventos.</Alert>}
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead className="border-b border-line text-xs uppercase tracking-wider text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">Quando</th>
              <th scope="col" className="px-4 py-3 font-medium">Evento</th>
              <th scope="col" className="px-4 py-3 font-medium">Conta</th>
              <th scope="col" className="px-4 py-3 font-medium">Origem</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {events.map((e) => (
              <tr key={e.id}>
                <td className="whitespace-nowrap px-4 py-3 text-muted">{formatDateTime(e.created_at)}</td>
                <td className={cn("px-4 py-3", ALERT_EVENTS.has(e.event) && "text-danger")}>{SECURITY_EVENT_LABEL[e.event] ?? e.event}</td>
                <td className="px-4 py-3 font-mono text-xs text-muted">{e.user_id ? e.user_id.slice(0, 8) : "—"}</td>
                <td className="px-4 py-3 text-xs text-muted">
                  {describeDevice(e.user_agent)}
                  {e.ip ? ` · ${e.ip}` : ""}
                </td>
              </tr>
            ))}
            {!events.length && !failed && (
              <tr>
                <td colSpan={4} className="px-4 py-10 text-center text-muted">Nenhum evento.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pagination basePath={evento ? `/admin/seguranca?evento=${evento}` : "/admin/seguranca"} page={page} hasMore={hasMore} />
    </>
  );
}
