/**
 * Planos de assinatura. Fonte única usada pela landing, pela página de planos
 * e (Fase 5) pelo controle de créditos e bloqueio de recursos no servidor.
 * Preços em centavos. Nenhuma cobrança acontece sem gateway configurado.
 */
export type PlanId = "pro" | "plus";

export type Plan = {
  id: PlanId;
  name: string;
  tagline: string;
  priceCents: number;
  videoGenerationsPerMonth: number;
  highlighted?: boolean;
  features: string[];
};

/** Teste grátis: só na primeira assinatura da conta. O cartão é pedido no início e a cobrança começa no 8º dia. */
export const TRIAL_DAYS = 7;
/** Vídeos de IA liberados durante o teste (o resto do plano vem com o primeiro pagamento). */
export const TRIAL_VIDEOS = 2;

export const PLANS: Plan[] = [
  {
    id: "pro",
    name: "PRO",
    tagline: "Perfeito para começar",
    priceCents: 6000,
    videoGenerationsPerMonth: 10,
    features: [
      "Marketplace completo",
      "Biblioteca de vídeos",
      "Studio IA",
      "Autopilot",
      "Analytics básico",
      "10 gerações de vídeo por mês",
    ],
  },
  {
    id: "plus",
    name: "PLUS",
    tagline: "Para quem quer escalar",
    priceCents: 12900,
    videoGenerationsPerMonth: 35,
    highlighted: true,
    features: [
      "Tudo do PRO",
      "Analytics avançado",
      "35 gerações de vídeo por mês",
      "Mais opções de personalização",
      "Suporte prioritário",
      "Recursos exclusivos",
    ],
  },
];
