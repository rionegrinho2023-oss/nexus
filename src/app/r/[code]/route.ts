import { NextResponse, type NextRequest } from "next/server";
import { createAnonClient } from "@/lib/supabase/anon";
import { CODE_RE, isLikelyBot } from "@/lib/tracking";

/**
 * Link rastreável público: /r/<código>. Conta o clique (sem guardar IP nem dados do
 * visitante) e redireciona para o link de afiliado que o usuário salvou.
 * Robôs, pré-visualizações e repetições do mesmo navegador em 30 min não contam.
 */
async function resolve(request: NextRequest, code: string, count: boolean) {
  if (!CODE_RE.test(code)) return notFound();
  const supabase = createAnonClient();
  if (!supabase) return notFound();

  const cookieName = `nx_${code}`;
  const repeat = request.cookies.has(cookieName);
  const shouldCount = count && !repeat && !isLikelyBot(request.headers.get("user-agent"));

  const { data, error } = await supabase.rpc("record_link_click", { p_code: code, p_count: shouldCount });
  if (error || typeof data !== "string" || !data.startsWith("https://")) return notFound();

  const res = NextResponse.redirect(data, 302);
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("X-Robots-Tag", "noindex");
  if (shouldCount) {
    res.cookies.set(cookieName, "1", { maxAge: 30 * 60, path: `/r/${code}`, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  }
  return res;
}

function notFound() {
  return new NextResponse("Link indisponível.", {
    status: 404,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" },
  });
}

export async function GET(request: NextRequest, ctx: RouteContext<"/r/[code]">) {
  return resolve(request, (await ctx.params).code, true);
}

export async function HEAD(request: NextRequest, ctx: RouteContext<"/r/[code]">) {
  return resolve(request, (await ctx.params).code, false);
}
