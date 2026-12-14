import { ChartLine, Megaphone, Search, WandSparkles } from "lucide-react";
import { Container, SectionHeading } from "@/components/ui";

const steps = [
  { icon: Search, title: "Escolha o produto", text: "Navegue pelo marketplace, filtre por comissão e categoria e salve seus favoritos." },
  { icon: WandSparkles, title: "Crie com IA", text: "Gere roteiros, legendas e prompts de vídeo no Studio IA ou uma campanha inteira no Autopilot." },
  { icon: Megaphone, title: "Divulgue", text: "Use seu link de afiliado e os materiais autorizados nas plataformas que você escolher." },
  { icon: ChartLine, title: "Acompanhe", text: "Veja cliques, conversões e comissões e compare criativos para melhorar a próxima campanha." },
];

export function HowItWorks() {
  return (
    <section id="como-funciona" className="border-y border-line bg-surface/40 py-20 sm:py-28">
      <Container>
        <SectionHeading eyebrow="Como funciona" title="Do produto ao resultado em quatro etapas" />
        <ol className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {steps.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="relative">
              <div className="card h-full p-6">
                <div className="flex items-center justify-between">
                  <span className="grid size-12 place-items-center rounded-2xl bg-brand text-white shadow-glow">
                    <Icon className="size-6" />
                  </span>
                  <span className="font-display text-5xl italic text-white/10">{i + 1}</span>
                </div>
                <h3 className="mt-5 text-lg font-bold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
