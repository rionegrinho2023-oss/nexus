/**
 * DADOS DEMONSTRATIVOS.
 * Usados apenas para ilustrar a interface enquanto não há integração real.
 * Todo componente que exibe estes dados deve mostrar o selo <DemoBadge />.
 * Nenhum valor aqui representa vendas, comissões ou links reais.
 */
export const DEMO = true as const;

export const demoKpis = [
  { label: "Vendas", value: "R$ 2.847,32", delta: "+12,5%", icon: "cart" },
  { label: "Cliques", value: "12,4 mil", delta: "+18,7%", icon: "users" },
  { label: "Conversão", value: "4,8%", delta: "+0,7 p.p.", icon: "trend" },
  { label: "Comissão", value: "R$ 135,90", delta: "+20,1%", icon: "star" },
] as const;

/** Série de 14 pontos para o gráfico de demonstração (valores relativos 0–100). */
export const demoSeries = [18, 24, 30, 27, 34, 30, 42, 47, 45, 58, 66, 61, 69, 76];

export type DemoProduct = {
  id: string;
  name: string;
  category: string;
  priceCents: number;
  commissionCents: number;
  videos: number;
  icon: "headphones" | "watch" | "airfryer" | "course";
};

export const demoProducts: DemoProduct[] = [
  { id: "demo-fone", name: "Fone Bluetooth Pro Max", category: "Tecnologia", priceCents: 18990, commissionCents: 1850, videos: 5, icon: "headphones" },
  { id: "demo-watch", name: "Smartwatch Ultra", category: "Tecnologia", priceCents: 32900, commissionCents: 3290, videos: 6, icon: "watch" },
  { id: "demo-airfryer", name: "Air Fryer 5L", category: "Casa", priceCents: 45200, commissionCents: 4520, videos: 5, icon: "airfryer" },
  { id: "demo-curso", name: "Curso de Edição Mobile", category: "Produtos digitais", priceCents: 19700, commissionCents: 9850, videos: 3, icon: "course" },
];

/** Séries por período para a prévia de Analytics (valores relativos 0–100). */
export const demoAnalytics = {
  "7": { clicks: "2,1 mil", conversions: "96", rate: "4,6%", commission: "R$ 412,30", series: [30, 42, 38, 55, 49, 63, 70] },
  "30": { clicks: "12,4 mil", conversions: "595", rate: "4,8%", commission: "R$ 1.835,90", series: [20, 26, 24, 31, 35, 33, 40, 44, 41, 49, 53, 50, 58, 62, 60, 68] },
  "90": { clicks: "33,8 mil", conversions: "1.488", rate: "4,4%", commission: "R$ 4.920,10", series: [12, 18, 15, 22, 27, 25, 33, 31, 38, 44, 41, 47, 55, 52, 60, 64, 61, 70, 74, 79] },
} as const;
