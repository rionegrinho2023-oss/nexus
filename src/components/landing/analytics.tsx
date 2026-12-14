import { DemoBadge, Container, SectionHeading } from "@/components/ui";
import { demoAnalytics } from "@/lib/demo-data";
import { MiniChart } from "./mini-chart";

const periods = ["7", "30", "90"] as const;

/**
 * Prévia de Analytics. As abas de período usam rádios + CSS (:has), então
 * funcionam sem JavaScript. Dados demonstrativos.
 */
export function AnalyticsSpotlight() {
  return (
    <section id="analytics" className="py-20 sm:py-28">
      <Container className="grid items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
        <div className="card group order-2 p-5 sm:p-6 lg:order-1">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <fieldset className="flex gap-1 rounded-full border border-line bg-black/40 p-1">
              <legend className="sr-only">Período</legend>
              {periods.map((p) => (
                <label
                  key={p}
                  className="cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-semibold text-ink-soft transition-colors has-checked:bg-brand has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-brand"
                >
                  <input
                    type="radio"
                    name="nx-period"
                    value={p}
                    id={`nx-period-${p}`}
                    defaultChecked={p === "30"}
                    className="sr-only"
                  />
                  {p} dias
                </label>
              ))}
            </fieldset>
            <DemoBadge />
          </div>

          {periods.map((p) => {
            const d = demoAnalytics[p];
            return (
              <div
                key={p}
                className={
                  p === "7"
                    ? "hidden group-has-[#nx-period-7:checked]:block"
                    : p === "30"
                      ? "hidden group-has-[#nx-period-30:checked]:block"
                      : "hidden group-has-[#nx-period-90:checked]:block"
                }
              >
                <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    ["Cliques", d.clicks],
                    ["Conversões", d.conversions],
                    ["Taxa", d.rate],
                    ["Comissões", d.commission],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-2xl border border-line bg-black/30 p-3.5">
                      <dt className="text-xs text-muted">{k}</dt>
                      <dd className="mt-1 text-lg font-bold">{v}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-5 h-44">
                  <MiniChart data={[...d.series]} id={`an-${p}`} />
                </div>
              </div>
            );
          })}
        </div>

        <div className="order-1 lg:order-2">
          <SectionHeading
            align="left"
            eyebrow="Analytics"
            title="Saiba o que funciona e onde investir seu tempo"
            description="Cliques, conversões, taxa de conversão e comissões por produto, por campanha e por período. Os números vêm das suas integrações e do que você registrar, sempre identificados pela origem."
          />
        </div>
      </Container>
    </section>
  );
}
