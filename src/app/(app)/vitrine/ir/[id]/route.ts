import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isHttpsUrl } from "@/lib/validation/catalog";
import { isUuid } from "@/lib/utils";

/**
 * "Ver na loja" da vitrine viral: conta o clique (uma vez por pessoa por dia, no banco)
 * e leva ao link da loja cadastrado pelo admin. Só para quem está logado.
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/vitrine/ir/[id]">) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return back(request);
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.redirect(new URL("/login?next=/vitrine", request.url), 303);

  const { data, error } = await supabase.rpc("record_viral_click", { p_video: id });
  if (error || typeof data !== "string" || !isHttpsUrl(data)) return back(request);
  const res = NextResponse.redirect(data, 302);
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}

function back(request: NextRequest) {
  const res = NextResponse.redirect(new URL("/vitrine?indisponivel=1", request.url), 303);
  res.headers.set("Cache-Control", "no-store");
  return res;
}
