import "server-only";
import { headers } from "next/headers";

/**
 * IP de quem fez o pedido. Na Vercel (e atrás de proxies confiáveis) o primeiro item de
 * x-forwarded-for é o do visitante. Serve para limitar tentativas e para o registro de segurança.
 */
export async function getRequestMeta() {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = (forwarded || h.get("x-real-ip") || "").slice(0, 64) || null;
  const userAgent = (h.get("user-agent") ?? "").slice(0, 300) || null;
  return { ip, userAgent };
}
