import {
  ChartColumn,
  Clapperboard,
  Film,
  Flame,
  FlaskConical,
  FolderKanban,
  Heart,
  LayoutDashboard,
  Radar,
  Rocket,
  Settings,
  ShoppingBag,
  Sparkles,
  CreditCard,
  type LucideIcon,
} from "lucide-react";

export type AppNavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Fase em que a tela ganha funcionalidade. Até lá mostra "Em breve". */
  phase?: number;
};

export const APP_NAV: { title: string; items: AppNavItem[] }[] = [
  {
    title: "Principal",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/marketplace", label: "Marketplace", icon: ShoppingBag },
      { href: "/vitrine", label: "Vitrine viral", icon: Flame },
      { href: "/favoritos", label: "Favoritos", icon: Heart },
      { href: "/projetos", label: "Projetos", icon: FolderKanban },
    ],
  },
  {
    title: "Criação",
    items: [
      { href: "/studio", label: "Studio IA", icon: Sparkles },
      { href: "/video-ia", label: "Vídeo IA", icon: Film },
      { href: "/autopilot", label: "Autopilot", icon: Rocket },
      { href: "/laboratorio", label: "Laboratório", icon: FlaskConical },
      { href: "/videos", label: "Vídeos", icon: Clapperboard },
    ],
  },
  {
    title: "Resultados",
    items: [
      { href: "/radar", label: "Radar", icon: Radar },
      { href: "/analytics", label: "Analytics", icon: ChartColumn },
    ],
  },
  {
    title: "Conta",
    items: [
      { href: "/assinatura", label: "Assinatura", icon: CreditCard },
      { href: "/configuracoes", label: "Configurações", icon: Settings },
    ],
  },
];

