import type { Metadata } from "next";
import { Check, Clapperboard, CreditCard, ExternalLink } from "lucide-react";
import { Alert } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/form";
import { PageHeader } from "@/components/app/page-header";
import { PLANS, TRIAL_DAYS, TRIAL_VIDEOS } from "@/config/plans";
import { requireUser } from "@/lib/auth/dal";
import { getEntitlements } from "@/lib/billing/access";
import { getBillingData } from "@/lib/data/billing";
import { cn, formatBRL, formatDate, formatDateTime } from "@/lib/utils";
import { openPortalAction, startCheckoutAction } from "./actions";

export const metadata: Metadata = { title: "Assinatura" };

const STATUS: Record<string, string> = {
  active: "Ativa",
  trialing: "Em teste",
  past_due: "Pagamento pendente",
  incomplete: "Aguardando pagamento",
  canceled: "Cancelada",
};
const PAYMENT_STATUS: Record<string, string> = { succeeded: "Pago", failed: "Falhou", pending: "Pendente", refunded: "Reembolsado" };
const TX_KIND: Record<string, string> = { grant: "Plano", purchase: "Compra", consumption: "Uso", refund: "Estorno", adjustment: "Ajuste" };

const ERRORS: Record<string, string> = {
  pagamentos: "Os pagamentos ainda não foram configurados neste servidor.",
  plano: "Plano inválido.",
  checkout: "Não foi possível abrir o pagamento agora. Tente de novo em instantes.",
  portal: "Não foi possível abrir o portal de assinatura agora. Tente de novo em instantes.",
  "sem-assinatura": "Você ainda não tem assinatura para gerenciar.",
};

export default async function AssinaturaPage({ searchParams }: PageProps<"/assinatura">) {
  const user = await requireUser();
  const [ent, billing, params] = await Promise.all([getEntitlements(), getBillingData(user.id), searchParams]);
  const sub = ent?.subscription ?? null;
  const currentPlan = PLANS.find((p) => p.id === sub?.plan_id);
  const status = typeof params.status === "string" ? params.status : null;
  const erro = typeof params.erro === "string" ? ERRORS[params.erro] : null;

  return (
    <>
      <PageHeader title="Assinatura" description="Seu plano, seus vídeos do mês e o histórico de pagamentos." />

      <div className="grid gap-3">
        {status === "sucesso" && (
          <Alert tone="success">Pagamento recebido pelo Stripe. A assinatura aparece aqui assim que o Stripe confirmar (normalmente em segundos).</Alert>
        )}
        {status === "cancelado" && <Alert tone="info">Pagamento cancelado. Nada foi cobrado.</Alert>}
        {erro && <Alert>{erro}</Alert>}
        {billing.failed && <Alert>Não foi possível carregar parte dos dados. Atualize a página em instantes.</Alert>}
        {ent && !ent.paymentsOn && (
          <Alert tone="info">
            {ent.isAdmin
              ? "Pagamentos desligados: preencha as variáveis STRIPE_* no .env.local (veja o README). Enquanto isso, todos os recursos ficam liberados para teste."
              : "Os pagamentos ainda não foram ligados pelo administrador. Enquanto isso, os recursos ficam liberados para teste."}
          </Alert>
        )}
      </div>

      <section className="mt-4 grid gap-4 md:grid-cols-2" aria-label="Resumo">
        <div className="card p-5">
          <div className="flex items-center justify-between text-sm text-muted">
            Plano atual <CreditCard className="size-4 text-brand" />
          </div>
          <p className="mt-3 text-2xl font-bold">{currentPlan ? currentPlan.name : "Sem plano"}</p>
          <p className="mt-1 text-sm text-muted">
            {sub
              ? `${STATUS[sub.status] ?? sub.status}${sub.current_period_end ? ` · ${sub.cancel_at_period_end ? "termina em" : "renova em"} ${formatDate(sub.current_period_end)}` : ""}`
              : "Escolha um plano abaixo."}
          </p>
          {sub?.status === "trialing" && (
            <p className="mt-2 text-sm text-ink-soft">
              Teste grátis com {TRIAL_VIDEOS} vídeos de IA. A primeira cobrança acontece{sub.current_period_end ? ` em ${formatDate(sub.current_period_end)}` : " no fim do teste"}
              {sub.cancel_at_period_end ? ", mas você já cancelou: nada será cobrado." : ". Cancele antes pelo botão abaixo se não quiser continuar."}
            </p>
          )}
          {ent?.paymentsOn && ent.customerId && (
            <form action={openPortalAction} className="mt-4">
              <SubmitButton className="w-full sm:w-auto" pendingLabel="Abrindo...">
                Gerenciar assinatura <ExternalLink className="size-4" />
              </SubmitButton>
            </form>
          )}
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between text-sm text-muted">
            Vídeos disponíveis <Clapperboard className="size-4 text-brand" />
          </div>
          <p className="mt-3 text-2xl font-bold">{billing.balance.toLocaleString("pt-BR")}</p>
          <p className="mt-1 text-sm text-muted">
            A cada mês pago, o saldo volta para o limite do plano (10 no PRO, 35 no PLUS). Não acumula de um mês para o outro. No teste grátis, {TRIAL_VIDEOS} vídeos.
          </p>
        </div>
      </section>

      <section className="mt-6" aria-labelledby="planos">
        <h2 id="planos" className="font-semibold">
          Planos
        </h2>
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          {PLANS.map((plan) => {
            const isCurrent = sub?.plan_id === plan.id;
            return (
              <div key={plan.id} className={cn("card flex flex-col p-5", plan.highlighted && "border-brand/40")}>
                <div className="flex items-baseline justify-between">
                  <p className="text-lg font-bold">{plan.name}</p>
                  <p>
                    <span className="text-2xl font-bold">{formatBRL(plan.priceCents)}</span>
                    <span className="text-sm text-muted">/mês</span>
                  </p>
                </div>
                <p className="text-sm text-muted">{plan.tagline}</p>
                <ul className="mt-4 grid flex-1 gap-2 text-sm">
                  {plan.features.map((f) => (
                    <li key={f} className="flex gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-brand" /> {f}
                    </li>
                  ))}
                </ul>
                <div className="mt-5">
                  {isCurrent ? (
                    <p className="rounded-xl border border-line px-4 py-3 text-center text-sm text-muted">Seu plano atual</p>
                  ) : !ent?.paymentsOn ? (
                    <p className="rounded-xl border border-line px-4 py-3 text-center text-sm text-muted">Pagamento ainda não disponível</p>
                  ) : sub ? (
                    <form action={openPortalAction}>
                      <SubmitButton className="w-full" pendingLabel="Abrindo...">
                        Trocar para {plan.name}
                      </SubmitButton>
                    </form>
                  ) : (
                    <form action={startCheckoutAction}>
                      <input type="hidden" name="plan" value={plan.id} />
                      <SubmitButton className="w-full" pendingLabel="Abrindo pagamento...">
                        {ent.trialEligible ? `Testar ${TRIAL_DAYS} dias grátis` : `Assinar ${plan.name}`}
                      </SubmitButton>
                      {ent.trialEligible && (
                        <p className="mt-2 text-center text-xs text-muted">
                          O cartão é pedido agora. Se não cancelar em {TRIAL_DAYS} dias, o Stripe cobra {formatBRL(plan.priceCents)} por mês.
                        </p>
                      )}
                    </form>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-muted">
          O pagamento é feito na página segura do Stripe. O NEXUS não vê nem guarda dados de cartão.
        </p>
      </section>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="card p-5" aria-labelledby="pagamentos">
          <h2 id="pagamentos" className="font-semibold">
            Pagamentos
          </h2>
          {billing.payments.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Nenhum pagamento ainda.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line text-sm">
              {billing.payments.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-muted">{formatDate(p.created_at)}</span>
                  <span className={cn(p.status === "failed" && "text-danger")}>{PAYMENT_STATUS[p.status] ?? p.status}</span>
                  <span className="font-medium">{p.currency.toLowerCase() === "brl" ? formatBRL(p.amount_cents) : `${(p.amount_cents / 100).toFixed(2)} ${p.currency.toUpperCase()}`}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="card p-5" aria-labelledby="extrato">
          <h2 id="extrato" className="font-semibold">
            Extrato de vídeos
          </h2>
          {billing.transactions.length === 0 ? (
            <p className="mt-3 text-sm text-muted">Nenhuma movimentação ainda.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line text-sm">
              {billing.transactions.map((t) => (
                <li key={t.id} className="grid grid-cols-[1fr_auto] gap-x-3 py-2">
                  <span className="truncate">
                    {TX_KIND[t.kind] ?? t.kind}: {t.reason}
                  </span>
                  <span className={cn("text-right font-medium", t.amount < 0 ? "text-danger" : "text-brand")}>
                    {t.amount > 0 ? "+" : ""}
                    {t.amount}
                  </span>
                  <span className="text-xs text-muted">{formatDateTime(t.created_at)}</span>
                  <span className="text-right text-xs text-muted">saldo {t.balance_after}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
