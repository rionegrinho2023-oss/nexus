import { ChevronDown } from "lucide-react";
import { Container, SectionHeading } from "@/components/ui";

const faqs = [
  {
    q: "O que é o Nexus?",
    a: "É uma plataforma para afiliados que reúne catálogo de produtos, criação de conteúdo com IA, montagem de campanhas e acompanhamento de resultados.",
  },
  {
    q: "Preciso ter experiência como afiliado?",
    a: "Não. O Nexus foi pensado para quem está começando e também para quem já divulga produtos e quer ganhar tempo.",
  },
  {
    q: "Como funcionam os créditos?",
    a: "Cada geração de conteúdo consome créditos conforme o tipo de operação. O plano PRO inclui 10 gerações de vídeo por mês e o PLUS inclui 35. Seu saldo e histórico de uso ficam visíveis na conta.",
  },
  {
    q: "Os links de afiliado são meus?",
    a: "Sim. Você usa os seus próprios links das plataformas de origem. O Nexus organiza os links, mas a comissão é paga pela plataforma do produto.",
  },
  {
    q: "Os números do painel são reais?",
    a: "Na sua conta, os números vêm das integrações que você conectar e do que você registrar, sempre com a origem identificada. Os valores desta página são apenas demonstrativos.",
  },
  {
    q: "Posso trocar de plano?",
    a: "Sim. Você pode mudar entre PRO e PLUS pela área de assinatura da sua conta.",
  },
];

export function Faq() {
  return (
    <section id="faq" className="py-20 sm:py-28">
      <Container className="max-w-3xl">
        <SectionHeading eyebrow="Dúvidas" title="Perguntas frequentes" />
        <div className="mt-12 space-y-3">
          {faqs.map(({ q, a }, i) => (
            <details key={q} className="card group p-0 open:border-brand/40" open={i === 0}>
              <summary className="flex cursor-pointer items-center justify-between gap-4 p-5 font-semibold">
                {q}
                <ChevronDown className="size-5 shrink-0 text-brand transition-transform group-open:rotate-180" />
              </summary>
              <p className="px-5 pb-5 text-sm leading-relaxed text-muted">{a}</p>
            </details>
          ))}
        </div>
      </Container>
    </section>
  );
}
