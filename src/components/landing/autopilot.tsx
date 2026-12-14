import { Rocket } from "lucide-react";
import { Badge, Container, SectionHeading } from "@/components/ui";

const steps = ["Escolha um produto", "Defina o público-alvo", "Escolha a plataforma", "Selecione o estilo", "Gere a campanha"];
const deliverables = [
  "Estratégia de divulgação",
  "Ideias e roteiros de vídeo",
  "Legendas, títulos e CTAs",
  "Prompts para vídeos",
  "Plano de testes de criativos",
  "Histórico salvo na sua conta",
];

export function AutopilotSpotlight() {
  return (
    <section id="autopilot" className="py-20 sm:py-28">
      <Container>
        <div className="card card-glow relative overflow-hidden p-6 sm:p-10 lg:p-14">
          <Rocket
            className="pointer-events-none absolute -right-6 -top-6 size-56 rotate-12 text-brand/15 sm:size-72"
            strokeWidth={1}
            aria-hidden
          />
          <div className="relative grid gap-10 lg:grid-cols-[1fr_1.1fr]">
            <div>
              <Badge>Novo</Badge>
              <div className="mt-4">
                <SectionHeading
                  align="left"
                  title={
                    <>
                      Autopilot: a campanha inteira em <span className="text-brand">5 passos</span>
                    </>
                  }
                  description="Você decide o produto e o público. O Autopilot organiza tudo o que a campanha precisa e guarda no seu histórico."
                />
              </div>
              <ul className="mt-8 grid gap-2 sm:grid-cols-2">
                {deliverables.map((d) => (
                  <li key={d} className="rounded-xl border border-line bg-black/30 px-4 py-3 text-sm text-ink-soft">
                    {d}
                  </li>
                ))}
              </ul>
            </div>
            <ol className="relative grid content-center gap-3">
              {steps.map((s, i) => (
                <li
                  key={s}
                  className="flex items-center gap-4 rounded-2xl border border-line bg-surface-2/80 p-4 backdrop-blur"
                >
                  <span
                    className={
                      i === steps.length - 1
                        ? "grid size-10 shrink-0 place-items-center rounded-full bg-brand font-bold text-white shadow-glow"
                        : "grid size-10 shrink-0 place-items-center rounded-full border border-brand/40 font-bold text-brand"
                    }
                  >
                    {i + 1}
                  </span>
                  <span className="font-semibold">{s}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </Container>
    </section>
  );
}
