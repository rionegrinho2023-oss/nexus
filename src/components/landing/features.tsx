import { ChartLine, Clapperboard, FlaskConical, Radar, Sparkles, Store, Target, Wallet } from "lucide-react";
import { Container, SectionHeading } from "@/components/ui";

const features = [
  { icon: Store, title: "Marketplace", text: "Catálogo de produtos por categoria, com comissão, preço, vídeos e materiais de divulgação." },
  { icon: Sparkles, title: "Studio IA", text: "Roteiros, anúncios, legendas, títulos e prompts de vídeo criados para o seu produto." },
  { icon: Target, title: "Autopilot", text: "Monte uma campanha completa: estratégia, criativos, textos e plano de testes." },
  { icon: Radar, title: "Radar de oportunidades", text: "Explore produtos novos, categorias populares e comissões disponíveis." },
  { icon: Clapperboard, title: "Biblioteca de vídeos", text: "Vídeos organizados por produto e estilo, com download dos arquivos autorizados." },
  { icon: FlaskConical, title: "Laboratório de criativos", text: "Compare criativos e campanhas com visualizações, cliques e conversões." },
  { icon: ChartLine, title: "Analytics", text: "Cliques, conversões e comissões por produto e por período de 7, 30 ou 90 dias." },
  { icon: Wallet, title: "Planos e créditos", text: "Saldo de créditos, histórico de uso e controle do seu plano em um só lugar." },
];

export function Features() {
  return (
    <section id="recursos" className="relative py-20 sm:py-28">
      <Container>
        <SectionHeading
          eyebrow="Por que escolher o Nexus"
          title="Uma plataforma completa para você vender mais"
          description="Da escolha do produto ao acompanhamento do resultado, cada etapa do trabalho de afiliado tem uma ferramenta própria."
        />
        <ul className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map(({ icon: Icon, title, text }) => (
            <li key={title} className="card group p-6 transition-colors hover:border-brand/40">
              <span className="grid size-12 place-items-center rounded-2xl border border-brand/25 bg-brand/10 text-brand transition-shadow group-hover:shadow-glow">
                <Icon className="size-6" />
              </span>
              <h3 className="mt-5 text-lg font-bold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{text}</p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
