import { ArrowRight, Check, Minus } from "lucide-react";
import { PLANS, TRIAL_DAYS, TRIAL_VIDEOS } from "@/config/plans";
import { ROUTES } from "@/config/site";
import { ButtonLink, Container, SectionHeading } from "@/components/ui";
import { cn, formatBRL } from "@/lib/utils";

const comparison: { feature: string; pro: boolean | string; plus: boolean | string }[] = [
  { feature: "Marketplace de produtos", pro: true, plus: true },
  { feature: "Biblioteca de vídeos", pro: true, plus: true },
  { feature: "Studio IA", pro: true, plus: true },
  { feature: "Autopilot", pro: true, plus: true },
  { feature: "Analytics", pro: "Básico", plus: "Avançado" },
  { feature: "Gerações de vídeo por mês", pro: "10", plus: "35" },
  { feature: "Opções extras de personalização", pro: false, plus: true },
  { feature: "Suporte prioritário", pro: false, plus: true },
  { feature: "Recursos exclusivos", pro: false, plus: true },
];

function Cell({ value }: { value: boolean | string }) {
  if (value === true) return <Check className="mx-auto size-5 text-brand" aria-label="Incluído" />;
  if (value === false) return <Minus className="mx-auto size-5 text-white/25" aria-label="Não incluído" />;
  return <span className="font-semibold">{value}</span>;
}

export function Pricing() {
  return (
    <section id="planos" className="relative py-20 sm:py-28">
      <div className="pointer-events-none absolute left-1/2 top-40 size-[600px] -translate-x-1/2 rounded-full bg-brand/10 blur-[140px]" aria-hidden />
      <Container className="relative">
        <SectionHeading
          eyebrow="Planos"
          title="Planos que impulsionam seu negócio"
          description={`Teste ${TRIAL_DAYS} dias grátis na primeira assinatura. Depois, cobrança mensal no cartão, e você cancela quando quiser.`}
        />

        <div className="mx-auto mt-14 grid max-w-4xl gap-6 md:grid-cols-2">
          {PLANS.map((plan) => (
            <div
              key={plan.id}
              className={cn("card flex flex-col p-7 sm:p-8", plan.highlighted && "card-glow shadow-glow-lg border-brand/60")}
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-2xl font-extrabold">{plan.name}</h3>
                  <p className="text-sm text-muted">{plan.tagline}</p>
                </div>
                {plan.highlighted && (
                  <span className="rounded-full bg-brand px-3 py-1 text-xs font-semibold text-white">Mais popular</span>
                )}
              </div>
              <p className="mt-6 flex items-baseline gap-1">
                <span className="text-5xl font-extrabold tracking-tight">{formatBRL(plan.priceCents).replace(",00", "")}</span>
                <span className="text-muted">/mês</span>
              </p>
              <ul className="mt-7 space-y-3">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-center gap-3 text-sm text-ink-soft">
                    <Check className="size-4 shrink-0 text-brand" /> {f}
                  </li>
                ))}
              </ul>
              <ButtonLink
                href={`${ROUTES.signup}?plano=${plan.id}`}
                variant={plan.highlighted ? "primary" : "outline"}
                className="mt-8 w-full"
              >
                Testar {TRIAL_DAYS} dias grátis <ArrowRight className="size-4" />
              </ButtonLink>
              <p className="mt-3 text-center text-xs text-muted">
                Inclui {TRIAL_VIDEOS} vídeos de IA no teste. Depois, {formatBRL(plan.priceCents)}/mês.
              </p>
            </div>
          ))}
        </div>

        <div className="mx-auto mt-16 max-w-4xl">
          <h3 className="text-center text-xl font-bold">Compare os planos</h3>
          <div className="card mt-6 overflow-x-auto">
            <table className="w-full min-w-[420px] text-sm">
              <thead>
                <tr className="border-b border-line text-left">
                  <th className="p-4 font-medium text-muted">Recurso</th>
                  <th className="w-24 p-4 text-center font-bold sm:w-32">PRO</th>
                  <th className="w-24 p-4 text-center font-bold text-brand sm:w-32">PLUS</th>
                </tr>
              </thead>
              <tbody>
                {comparison.map((row) => (
                  <tr key={row.feature} className="border-b border-line last:border-0">
                    <td className="p-4 text-ink-soft">{row.feature}</td>
                    <td className="p-4 text-center"><Cell value={row.pro} /></td>
                    <td className="p-4 text-center"><Cell value={row.plus} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Container>
    </section>
  );
}
