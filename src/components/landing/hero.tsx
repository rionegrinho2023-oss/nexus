import {
  ArrowRight,
  ChartColumn,
  Bookmark,
  Box,
  Headphones,
  Play,
  Rocket,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Zap,
  CircleGauge,
  Target,
  GraduationCap,
} from "lucide-react";
import { Suspense } from "react";
import { Badge, ButtonLink, Container } from "@/components/ui";
import { GuestHeroCta, HeroPrimaryCta } from "@/components/layout/session-actions";
import { DashboardPreview } from "./dashboard-preview";

const trust = [
  { icon: Zap, label: "Tudo em um" },
  { icon: ChartColumn, label: "Métricas transparentes" },
  { icon: ShieldCheck, label: "Dados protegidos" },
  { icon: GraduationCap, label: "Feito para iniciantes" },
];

const quickTools = [
  { icon: Play, title: "Studio IA", sub: "Gerar conteúdo", href: "#studio" },
  { icon: Target, title: "Autopilot", sub: "Campanhas", href: "#autopilot" },
  { icon: TrendingUp, title: "Radar", sub: "Oportunidades", href: "#recursos" },
  { icon: CircleGauge, title: "Analytics", sub: "Resultados", href: "#analytics" },
  { icon: Bookmark, title: "Favoritos", sub: "Seus produtos", href: "#recursos" },
  { icon: Box, title: "Catálogo", sub: "Produtos", href: "#produtos" },
];

function PhoneMockup() {
  return (
    <div className="relative mx-auto h-[340px] w-full max-w-[520px] sm:h-[380px]" aria-hidden>
      {/* Arco de luz */}
      <div className="absolute inset-x-0 top-1/2 h-40 -translate-y-1/4 rounded-[50%] border-t-2 border-brand/70 shadow-[0_-12px_40px_-6px_rgba(255,96,56,0.6)]" />
      <div className="absolute left-1/2 top-1/2 size-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand/20 blur-3xl" />

      {/* Celular */}
      <div className="absolute left-1/2 top-2 h-[310px] w-[170px] -translate-x-1/2 rotate-[8deg] animate-float rounded-[2.2rem] border border-line-strong bg-surface-3 p-2 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)] sm:h-[350px] sm:w-[190px]">
        <div className="relative h-full overflow-hidden rounded-[1.8rem] bg-[radial-gradient(80%_60%_at_50%_40%,#3a2016,#0d0d0e_75%)]">
          <div className="absolute left-1/2 top-2 h-4 w-16 -translate-x-1/2 rounded-full bg-black" />
          <Headphones className="absolute left-1/2 top-[30%] size-24 -translate-x-1/2 text-ink/90" strokeWidth={1} />
          <div className="absolute left-1/2 top-[44%] grid size-11 -translate-x-1/2 place-items-center rounded-full bg-white/90 text-black">
            <Play className="ml-0.5 size-5 fill-current" />
          </div>
          <div className="absolute inset-x-3 bottom-4 rounded-xl bg-black/50 p-2.5 backdrop-blur">
            <p className="text-[10px] font-semibold text-brand-300">Vídeo gerado no Studio IA</p>
            <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/15">
              <div className="h-full w-2/3 rounded-full bg-brand" />
            </div>
          </div>
        </div>
      </div>

      {/* Cartões flutuantes */}
      <div className="card absolute left-0 top-6 w-36 -rotate-[10deg] p-3 shadow-2xl sm:left-2 sm:top-12 sm:w-48 sm:p-3.5">
        <p className="flex items-center gap-2 font-bold">
          <Sparkles className="size-5 text-brand" /> Studio IA
        </p>
        <p className="mt-1 text-[11px] text-muted sm:text-xs">Roteiros, legendas e prompts de vídeo com IA</p>
      </div>
      <div className="card absolute bottom-6 right-0 w-36 rotate-[9deg] p-3 shadow-2xl sm:bottom-auto sm:right-2 sm:top-28 sm:w-48 sm:p-3.5">
        <p className="flex items-center gap-2 font-bold">
          <Rocket className="size-5 text-brand" /> Autopilot
        </p>
        <p className="mt-1 text-[11px] text-muted sm:text-xs">Campanhas completas em poucos cliques</p>
      </div>
    </div>
  );
}

export function Hero() {
  return (
    <section id="inicio" className="relative overflow-hidden">
      <div className="bg-grid pointer-events-none absolute inset-0" aria-hidden />
      <div className="pointer-events-none absolute -left-40 top-40 size-[520px] rounded-full bg-brand/10 blur-[120px]" aria-hidden />

      <Container className="relative grid gap-10 py-12 lg:grid-cols-[1.05fr_1fr] lg:gap-12 lg:py-16">
        <div className="animate-fade-up">
          <Badge>
            <span className="size-1.5 rounded-full bg-brand" /> Plataforma completa para afiliados
          </Badge>
          <h1 className="mt-6 text-[2.6rem] font-extrabold leading-[1.02] tracking-tight text-balance sm:text-6xl xl:text-7xl">
            Seu negócio de afiliado{" "}
            <span className="font-display font-normal italic text-gradient pr-2">começa aqui.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg text-ink-soft text-pretty">
            Descubra produtos, crie campanhas e acompanhe seus resultados em um só lugar.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Suspense fallback={<GuestHeroCta />}>
              <HeroPrimaryCta />
            </Suspense>
            <ButtonLink href="#demo" variant="secondary" size="lg">
              <span className="grid size-6 place-items-center rounded-full bg-brand">
                <Play className="ml-0.5 size-3 fill-white text-white" />
              </span>
              Ver demonstração
            </ButtonLink>
          </div>

          <div className="mt-6">
            <PhoneMockup />
          </div>

          <ul className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {trust.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-2 rounded-full border border-line bg-surface/70 px-3 py-2 text-xs text-ink-soft">
                <Icon className="size-4 shrink-0 text-brand" /> {label}
              </li>
            ))}
          </ul>
        </div>

        <div id="demo" className="flex animate-fade-up flex-col gap-5 [animation-delay:150ms]">
          <DashboardPreview />

          <div className="card p-5">
            <div className="flex items-center justify-between">
              <p className="text-lg font-bold">Ferramentas rápidas</p>
              <a href="#recursos" className="inline-flex items-center gap-1 text-sm text-ink-soft hover:text-brand">
                Ver todas <ArrowRight className="size-4" />
              </a>
            </div>
            <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {quickTools.map(({ icon: Icon, title, sub, href }) => (
                <li key={title}>
                  <a
                    href={href}
                    className="group flex h-full flex-col items-center rounded-2xl border border-line bg-black/30 p-4 text-center transition-all hover:-translate-y-0.5 hover:border-brand/50 hover:bg-brand/5"
                  >
                    <Icon className="size-7 text-brand transition-transform group-hover:scale-110" />
                    <span className="mt-3 text-sm font-semibold">{title}</span>
                    <span className="text-xs text-muted">{sub}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Container>
    </section>
  );
}
