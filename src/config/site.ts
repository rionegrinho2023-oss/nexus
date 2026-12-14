/**
 * Configuração central do site e mapa de rotas.
 * Toda navegação usa ROUTES para evitar links quebrados quando novas fases entrarem.
 */
export const siteConfig = {
  name: "NEXUS",
  tagline: "Tudo para transformar conteúdo em oportunidades de venda.",
  description:
    "Plataforma para afiliados: descubra produtos, crie campanhas com IA e acompanhe seus resultados em um só lugar.",
};

export const ROUTES = {
  home: "/",
  login: "/login",
  signup: "/cadastro",
  forgotPassword: "/recuperar-senha",
  dashboard: "/dashboard",
  marketplace: "/marketplace",
} as const;

/** Links da navbar da landing (âncoras na própria página). */
export const landingNav = [
  { label: "Início", href: "#inicio" },
  { label: "Produtos", href: "#produtos" },
  { label: "Studio IA", href: "#studio" },
  { label: "Autopilot", href: "#autopilot" },
  { label: "Analytics", href: "#analytics" },
  { label: "Planos", href: "#planos" },
] as const;
