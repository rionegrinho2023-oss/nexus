import { ArrowRight, Crown } from "lucide-react";
import { ROUTES } from "@/config/site";
import { ButtonLink, Container } from "@/components/ui";

export function CtaBanner() {
  return (
    <section className="pb-20 sm:pb-28">
      <Container>
        <div className="card card-glow relative flex flex-col items-start gap-6 overflow-hidden p-8 sm:flex-row sm:items-center sm:justify-between sm:p-10">
          <div className="pointer-events-none absolute -bottom-24 right-10 h-48 w-[70%] rounded-[50%] border-t-2 border-brand/60 shadow-[0_-10px_40px_-6px_rgba(255,96,56,0.6)]" aria-hidden />
          <div className="relative flex items-center gap-4">
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand/15 text-brand">
              <Crown className="size-7" />
            </span>
            <p className="max-w-lg text-xl font-bold leading-snug sm:text-2xl">
              Comece agora e transforme suas ideias em uma máquina de vendas.
            </p>
          </div>
          <ButtonLink href={ROUTES.signup} size="lg" className="relative">
            Criar minha conta <ArrowRight className="size-4" />
          </ButtonLink>
        </div>
      </Container>
    </section>
  );
}
