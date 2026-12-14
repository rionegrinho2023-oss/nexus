import type { NextConfig } from "next";

/**
 * NEXT_OUTPUT=export gera uma versão estática (pasta .next-preview/) usada só para prévia.
 * O build normal mantém servidor, rotas de API e cabeçalhos de segurança.
 */
const isExport = process.env.NEXT_OUTPUT === "export";

const isDev = process.env.NODE_ENV !== "production";

/** Origem do Supabase liberada só para chamadas de rede (connect-src). */
function supabaseOrigin() {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    return url ? new URL(url).origin : "";
  } catch {
    return "";
  }
}

const sb = supabaseOrigin();
const csp = [
  "default-src 'self'",
  // Next injeta scripts inline de hidratação; 'unsafe-eval' só em desenvolvimento.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  // Imagens de produto e capas de vídeo são links https cadastrados pelo admin.
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  // Vídeos de IA prontos: links temporários do Storage do Supabase.
  `media-src 'self' blob:${sb ? ` ${sb}` : ""}`,
  `connect-src 'self'${sb ? ` ${sb} ${sb.replace(/^https/, "wss")}` : ""}${isDev ? " ws:" : ""}`,
  // Player oficial do TikTok na vitrine viral.
  "frame-src https://www.tiktok.com",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "base-uri 'self'",
  // Checkout e portal do Stripe (redirecionamento depois de enviar o formulário de assinatura).
  "form-action 'self' https://checkout.stripe.com https://billing.stripe.com",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
];

const nextConfig: NextConfig = {
  // Cache Components não é compatível com export estático (usado só na prévia).
  cacheComponents: !isExport,
  partialPrefetching: !isExport,
  poweredByHeader: false,
  ...(isExport
    ? { output: "export", distDir: ".next-preview", images: { unoptimized: true } }
    : {
        async headers() {
          return [
            { source: "/:path*", headers: securityHeaders },
            // O service worker precisa ser revalidado sempre para que atualizações cheguem ao celular.
            { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
          ];
        },
      }),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
