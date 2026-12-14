import { ArrowRight, Play } from "lucide-react";
import { ROUTES } from "@/config/site";
import { ButtonLink, Container, DemoBadge, SectionHeading } from "@/components/ui";
import { demoProducts } from "@/lib/demo-data";
import { formatBRL } from "@/lib/utils";
import { ProductArt } from "./product-art";

export function Products() {
  return (
    <section id="produtos" className="py-20 sm:py-28">
      <Container>
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <SectionHeading
            align="left"
            eyebrow="Produtos em destaque"
            title="Encontre o produto certo para divulgar"
            description="Cada produto traz preço, comissão, plataforma de origem, vídeos e materiais prontos."
          />
          <DemoBadge label="Produtos de exemplo" />
        </div>

        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {demoProducts.map((p) => (
            <li key={p.id} className="card group flex flex-col p-3 transition-all hover:-translate-y-1 hover:border-brand/40">
              <ProductArt icon={p.icon} />
              <div className="flex flex-1 flex-col px-2 pb-2 pt-4">
                <p className="text-xs text-muted">{p.category}</p>
                <h3 className="mt-1 font-bold">{p.name}</h3>
                <p className="mt-3 text-sm text-ink-soft">
                  Comissão: <span className="font-bold text-brand">{formatBRL(p.commissionCents)}</span>
                </p>
                <p className="text-xs text-muted">Preço: {formatBRL(p.priceCents)}</p>
                <p className="mt-auto flex items-center gap-2 pt-4 text-xs text-muted">
                  <span className="grid size-6 place-items-center rounded-full border border-line">
                    <Play className="ml-0.5 size-3" />
                  </span>
                  {p.videos} vídeos
                </p>
              </div>
            </li>
          ))}
        </ul>

        <div className="mt-10 flex justify-center">
          <ButtonLink href={ROUTES.marketplace} variant="secondary">
            Ver catálogo completo <ArrowRight className="size-4" />
          </ButtonLink>
        </div>
      </Container>
    </section>
  );
}
