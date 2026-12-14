import { Check, Sparkles } from "lucide-react";
import { Badge, Container, SectionHeading } from "@/components/ui";

const outputs = ["Roteiros de vídeo", "Anúncios", "Legendas", "Descrições", "Títulos", "Chamadas para ação", "Prompts para vídeos", "Ideias de conteúdo"];
const styles = ["UGC", "Cinematográfico", "Review", "Unboxing", "Storytelling", "Demonstração", "Publicidade"];

export function StudioSpotlight() {
  return (
    <section id="studio" className="relative py-20 sm:py-28">
      <div className="pointer-events-none absolute right-0 top-1/3 size-[480px] rounded-full bg-brand/10 blur-[120px]" aria-hidden />
      <Container className="relative grid items-center gap-12 lg:grid-cols-2">
        <div>
          <SectionHeading
            align="left"
            eyebrow="Studio IA"
            title="Conteúdo pronto para postar, feito para o seu produto"
            description="Escolha o produto, a plataforma, a duração, o idioma, o estilo e o público. O Studio IA monta o material com o provedor de IA configurado na plataforma."
          />
          <ul className="mt-8 grid grid-cols-2 gap-x-6 gap-y-3">
            {outputs.map((o) => (
              <li key={o} className="flex items-center gap-2.5 text-sm text-ink-soft">
                <Check className="size-4 shrink-0 text-brand" /> {o}
              </li>
            ))}
          </ul>
        </div>

        <figure className="card card-glow p-5 sm:p-6" aria-label="Prévia da interface do Studio IA">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-2 font-bold">
              <Sparkles className="size-5 text-brand" /> Novo conteúdo
            </p>
            <Badge>Prévia da interface</Badge>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-2" aria-hidden>
            {[
              ["Produto", "Fone Bluetooth Pro Max"],
              ["Plataforma", "TikTok"],
              ["Duração", "30 segundos"],
              ["Público", "Jovens 18–24"],
            ].map(([k, v]) => (
              <div key={k} className="rounded-xl border border-line bg-black/30 px-3.5 py-2.5">
                <p className="text-[11px] text-muted">{k}</p>
                <p className="text-sm font-medium">{v}</p>
              </div>
            ))}
          </div>
          <p className="mt-5 text-xs font-medium text-muted">Estilo</p>
          <div className="mt-2 flex flex-wrap gap-2" aria-hidden>
            {styles.map((s, i) => (
              <span
                key={s}
                className={
                  i === 0
                    ? "rounded-full border border-brand bg-brand/15 px-3 py-1 text-xs font-medium text-brand-300"
                    : "rounded-full border border-line px-3 py-1 text-xs text-ink-soft"
                }
              >
                {s}
              </span>
            ))}
          </div>
          <div className="mt-5 rounded-xl border border-dashed border-line-strong bg-black/30 p-4 text-sm text-muted">
            <p className="font-semibold text-ink">Gancho (0–3s)</p>
            <p className="mt-1">Exemplo de saída: o roteiro aparece aqui, dividido por cena, com legenda e chamada para ação.</p>
          </div>
        </figure>
      </Container>
    </section>
  );
}
