import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

/** Manifesto do app instalável (Android "Instalar app", iPhone "Adicionar à Tela de Início"). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/dashboard",
    name: siteConfig.name,
    short_name: siteConfig.name,
    description: siteConfig.description,
    lang: "pt-BR",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#080808",
    theme_color: "#080808",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
