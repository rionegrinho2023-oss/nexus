import { ArrowLeft, Construction } from "lucide-react";
import { ROUTES } from "@/config/site";
import { ButtonLink, Logo } from "@/components/ui";

/**
 * Tela provisória para rotas que pertencem a uma fase seguinte.
 * Evita links quebrados na landing e deixa claro que a área ainda não está ativa.
 */
export function ComingSoon({ title, description, badge = "Em breve" }: { title: string; description: string; badge?: string | null }) {
  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden px-4 py-16">
      <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
      <div className="pointer-events-none absolute left-1/2 top-1/3 size-[460px] -translate-x-1/2 rounded-full bg-brand/15 blur-[120px]" aria-hidden />
      <div className="card card-glow relative w-full max-w-md p-8 text-center">
        <Logo className="justify-center" />
        <span className="mx-auto mt-8 grid size-14 place-items-center rounded-2xl bg-brand/15 text-brand">
          <Construction className="size-7" />
        </span>
        <h1 className="mt-5 text-2xl font-bold">{title}</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">{description}</p>
        {badge && <p className="mt-4 inline-flex rounded-full border border-line-strong px-3 py-1 text-xs text-ink-soft">{badge}</p>}
        <div className="mt-8">
          <ButtonLink href={ROUTES.home} variant="secondary" className="w-full">
            <ArrowLeft className="size-4" /> Voltar para o início
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
