import type { Metadata } from "next";
import { LogOut } from "lucide-react";
import { buttonClasses } from "@/components/ui";
import { PageHeader } from "@/components/app/page-header";
import { InstallApp } from "@/components/app/install-app";
import { signOutAction } from "@/app/(auth)/actions";
import { Alert } from "@/components/ui/form";
import { getAuthState, hasAdminRole, requireUser } from "@/lib/auth/dal";
import { describeDevice, listMySecurityEvents, SECURITY_EVENT_LABEL } from "@/lib/data/security";
import { getCurrentProfile } from "@/lib/data/account";
import { formatDate, formatDateTime } from "@/lib/utils";
import { DeleteAccountForm, PasswordForm, ProfileForm } from "./forms";
import { MfaSection } from "./mfa-section";

export const metadata: Metadata = { title: "Configurações" };

export default async function SettingsPage({ searchParams }: PageProps<"/configuracoes">) {
  const user = await requireUser();
  const [profile, auth, isAdminRole, { events, failed }, params] = await Promise.all([
    getCurrentProfile(),
    getAuthState(),
    hasAdminRole(),
    listMySecurityEvents(user.id),
    searchParams,
  ]);
  const mfaRequired = params.mfa === "obrigatorio";

  return (
    <>
      <PageHeader title="Configurações" description="Seus dados de acesso e de perfil." />
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-5" aria-labelledby="perfil">
          <h2 id="perfil" className="font-semibold">
            Perfil
          </h2>
          <dl className="mt-3 grid gap-1 text-sm">
            <div className="flex gap-2">
              <dt className="text-muted">E-mail:</dt>
              <dd className="truncate">{user.email}</dd>
            </div>
            {profile?.created_at && (
              <div className="flex gap-2">
                <dt className="text-muted">Conta criada em:</dt>
                <dd>{formatDate(profile.created_at)}</dd>
              </div>
            )}
          </dl>
          <div className="mt-5">
            <ProfileForm fullName={profile?.full_name ?? ""} />
          </div>
        </section>

        <section className="card p-5" aria-labelledby="senha">
          <h2 id="senha" className="font-semibold">
            Alterar senha
          </h2>
          <div className="mt-5">
            <PasswordForm />
          </div>
        </section>

        <section id="seguranca" className="card scroll-mt-24 p-5 lg:col-span-2" aria-labelledby="duas-etapas">
          <h2 id="duas-etapas" className="font-semibold">
            Verificação em duas etapas
          </h2>
          {(mfaRequired || (isAdminRole && !auth.hasMfa)) && (
            <div className="mt-3">
              <Alert tone="info">Contas de administrador só acessam o painel admin com a verificação em duas etapas ativa. Ative abaixo e entre de novo.</Alert>
            </div>
          )}
          <div className="mt-4">
            <MfaSection enabled={auth.hasMfa} adminRequired={isAdminRole} />
          </div>
        </section>

        <section className="card p-5 lg:col-span-2" aria-labelledby="atividade">
          <h2 id="atividade" className="font-semibold">
            Atividade recente da conta
          </h2>
          <p className="mt-1 text-sm text-muted">Se aparecer algo que não foi você, troque a senha e ative a verificação em duas etapas.</p>
          {failed && <p className="mt-3 text-sm text-danger">Não foi possível carregar a atividade.</p>}
          {!failed && events.length === 0 && <p className="mt-3 text-sm text-muted">Nenhuma atividade registrada ainda.</p>}
          {events.length > 0 && (
            <ul className="mt-3 divide-y divide-line text-sm">
              {events.map((e) => (
                <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span>{SECURITY_EVENT_LABEL[e.event] ?? e.event}</span>
                  <span className="text-xs text-muted">
                    {describeDevice(e.user_agent)}
                    {e.ip ? ` · IP ${e.ip}` : ""} · {formatDateTime(e.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5 lg:col-span-2" aria-labelledby="app-celular">
          <h2 id="app-celular" className="font-semibold">
            App no celular
          </h2>
          <p className="mt-1 mb-4 text-sm text-muted">Instale o NEXUS na tela inicial e abra como um aplicativo, em tela cheia.</p>
          <InstallApp />
        </section>

        <section className="card p-5 lg:col-span-2" aria-labelledby="sessao">
          <h2 id="sessao" className="font-semibold">
            Sessão
          </h2>
          <p className="mt-1 text-sm text-muted">Sair encerra o acesso neste navegador.</p>
          <form action={signOutAction} className="mt-4">
            <button type="submit" className={buttonClasses("secondary", "sm")}>
              <LogOut className="size-4" /> Sair da conta
            </button>
          </form>
        </section>

        <section className="card border-danger/30 p-5 lg:col-span-2" aria-labelledby="excluir">
          <h2 id="excluir" className="font-semibold text-danger">
            Excluir conta
          </h2>
          <p className="mt-1 mb-4 text-sm text-muted">
            Apaga para sempre seu perfil, projetos, favoritos, links, textos e vídeos gerados. Não dá para desfazer. Se tiver assinatura ativa, cancele antes.
          </p>
          <DeleteAccountForm />
        </section>
      </div>
    </>
  );
}
