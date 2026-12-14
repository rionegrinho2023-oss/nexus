import { describe, expect, it, vi } from "vitest";
import { viralSearchTerm } from "@/lib/validation/catalog";
import { extractTikTokVideo, isShortTikTokUrl, pairLinks, parseTikTokOembed, parseTikTokUrl, productNameFromCaption, productSlug, safeTikTokProductUrl, safeTikTokUrl, splitLinks, tiktokPlayerUrl } from "@/lib/viral/tiktok";

vi.mock("server-only", () => ({}));
const { resolveTikTokLink } = await import("@/lib/viral/tiktok-fetch");

describe("links do TikTok", () => {
  it("aceita o link completo e tira parâmetros de rastreio", () => {
    expect(parseTikTokUrl("https://www.tiktok.com/@loja.top_1/video/7317396839393455406?is_from_webapp=1&sender_device=pc")).toEqual({
      videoId: "7317396839393455406",
      handle: "loja.top_1",
      url: "https://www.tiktok.com/@loja.top_1/video/7317396839393455406",
    });
    expect(parseTikTokUrl("https://m.tiktok.com/@abc/video/12345678/")?.videoId).toBe("12345678");
  });

  it("recusa http, outros sites, portas, usuário na URL e caminhos estranhos", () => {
    for (const bad of [
      "http://www.tiktok.com/@abc/video/12345678",
      "https://tiktok.com.evil.com/@abc/video/12345678",
      "https://evil.com/@abc/video/12345678",
      "https://www.tiktok.com:8443/@abc/video/12345678",
      "https://user@www.tiktok.com/@abc/video/12345678",
      "https://www.tiktok.com/@abc/video/123",
      "https://www.tiktok.com/@abc/video/12345678/../x",
      "https://www.tiktok.com/@a<b/video/12345678",
      "javascript:alert(1)",
      "",
    ]) {
      expect(parseTikTokUrl(bad)).toBeNull();
    }
  });

  it("reconhece link curto para pedir o completo", () => {
    expect(isShortTikTokUrl("https://vm.tiktok.com/ZMabc/")).toBe(true);
    expect(parseTikTokUrl("https://vm.tiktok.com/ZMabc/")).toBeNull();
  });

  it("player oficial só com número validado", () => {
    expect(tiktokPlayerUrl("7317396839393455406")).toBe("https://www.tiktok.com/player/v1/7317396839393455406");
    expect(() => tiktokPlayerUrl("1/../../x")).toThrow();
  });
});

describe("vários links do TikTok", () => {

  it("separa links únicos por linha, espaço ou vírgula", () => {
    expect(splitLinks("a\n b , a;c\n\n")).toEqual(["a", "b", "c"]);
  });

  it("acha o número do vídeo no link completo e no formato antigo", () => {
    expect(extractTikTokVideo("https://www.tiktok.com/@loja/video/7317396839393455406?x=1")).toEqual({ videoId: "7317396839393455406", handle: "loja" });
    expect(extractTikTokVideo("https://m.tiktok.com/v/7317396839393455406.html")).toEqual({ videoId: "7317396839393455406", handle: null });
    expect(extractTikTokVideo("https://vm.tiktok.com/ZMabc/")).toBeNull();
    expect(extractTikTokVideo("https://evil.com/v/7317396839393455406.html")).toBeNull();
  });

  it("só segue endereços https do TikTok", () => {
    expect(safeTikTokUrl("https://vm.tiktok.com/ZMabc/")).not.toBeNull();
    for (const bad of ["http://vm.tiktok.com/x", "https://vm.tiktok.com.evil.com/x", "https://u@vm.tiktok.com/x", "https://vm.tiktok.com:8080/x", "https://169.254.169.254/"]) {
      expect(safeTikTokUrl(bad)).toBeNull();
    }
  });

  it("limpa o oEmbed", () => {
    expect(parseTikTokOembed({ title: "  Olha\nisso #achadinhos ", author_unique_id: "loja.top", thumbnail_url: "https://p16.tiktokcdn.com/x.jpg" })).toEqual({
      title: "Olha isso #achadinhos",
      handle: "loja.top",
      thumbnailUrl: "https://p16.tiktokcdn.com/x.jpg",
    });
    expect(parseTikTokOembed({ title: "x".repeat(300), author_unique_id: "a<b", thumbnail_url: "javascript:alert(1)" })).toEqual({ title: "x".repeat(160), handle: null, thumbnailUrl: null });
    expect(parseTikTokOembed(null)).toBeNull();
    expect(parseTikTokOembed({})).toBeNull();
  });
});

describe("seguir link curto", () => {
  const redirect = (to: string) => new Response(null, { status: 301, headers: { location: to } });

  it("segue o link curto até o vídeo", async () => {
    const f = vi.fn().mockResolvedValueOnce(redirect("https://www.tiktok.com/@loja/video/7317396839393455406?_r=1"));
    expect(await resolveTikTokLink("https://vm.tiktok.com/ZMabc/", f as unknown as typeof fetch)).toEqual({ videoId: "7317396839393455406", handle: "loja" });
  });

  it("não segue para fora do TikTok nem abre outros sites", async () => {
    const f = vi.fn().mockResolvedValueOnce(redirect("https://evil.com/@loja/video/7317396839393455406"));
    expect(await resolveTikTokLink("https://vm.tiktok.com/ZMabc/", f as unknown as typeof fetch)).toBeNull();
    const g = vi.fn();
    expect(await resolveTikTokLink("https://evil.com/x", g as unknown as typeof fetch)).toBeNull();
    expect(g).not.toHaveBeenCalled();
  });

  it("para depois de poucos redirecionamentos", async () => {
    const f = vi.fn().mockResolvedValue(redirect("https://vm.tiktok.com/ZMloop/"));
    expect(await resolveTikTokLink("https://vm.tiktok.com/ZMabc/", f as unknown as typeof fetch)).toBeNull();
    expect(f).toHaveBeenCalledTimes(4);
  });
});

describe("produto a partir da legenda", () => {
  it("tira hashtags, @ e links da legenda", () => {
    expect(productNameFromCaption("Kit de pincéis profissional 12 peças #maquiagem #fyp @loja https://x.co/a", "loja")).toBe("Kit de pincéis profissional 12 peças");
  });
  it("corta legenda longa numa palavra inteira", () => {
    const name = productNameFromCaption("Garrafa térmica de aço inox que mantém gelado por 24 horas e quente por 12 horas, ideal para academia e trabalho", null);
    expect(name.length).toBeLessThanOrEqual(80);
    expect(name.endsWith(" ")).toBe(false);
  });
  it("legenda só de hashtags vira nome provisório", () => {
    expect(productNameFromCaption("#fyp #viral", "loja.br")).toBe("Produto do vídeo de @loja.br");
    expect(productNameFromCaption("", null)).toBe("Produto do TikTok");
  });
  it("endereço válido e diferente por vídeo", () => {
    const a = productSlug("Kit de Pincéis!", "7300000000011111111");
    expect(a).toBe("kit-de-pinceis-11111111");
    expect(a).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    expect(productSlug("###", "7300000000022222222", "ab12")).toBe("produto-tiktok-22222222-ab12");
  });
});

describe("importar em pares (vídeo + produto)", () => {
  const isVideo = (l: string) => l.includes("/video/");
  it("link de baixo vira o produto do vídeo de cima", () => {
    const r = pairLinks(
      ["https://www.tiktok.com/@a/video/111111111", "https://vm.tiktok.com/ZMprod1/", "https://www.tiktok.com/@b/video/222222222", "https://www.tiktok.com/@c/video/333333333", "https://vm.tiktok.com/ZMprod3/"],
      isVideo,
    );
    expect(r.pairs).toEqual([
      { video: "https://www.tiktok.com/@a/video/111111111", product: "https://vm.tiktok.com/ZMprod1/" },
      { video: "https://www.tiktok.com/@b/video/222222222", product: null },
      { video: "https://www.tiktok.com/@c/video/333333333", product: "https://vm.tiktok.com/ZMprod3/" },
    ]);
    expect(r.invalid).toEqual([]);
  });
  it("produto sem vídeo antes, segundo produto e link de fora do TikTok são inválidos", () => {
    const r = pairLinks(["https://vm.tiktok.com/ZMsolto/", "https://www.tiktok.com/@a/video/111111111", "https://vm.tiktok.com/ZM1/", "https://vm.tiktok.com/ZM2/", "https://evil.com/x"], isVideo);
    expect(r.pairs).toHaveLength(1);
    expect(r.invalid).toEqual(["https://vm.tiktok.com/ZMsolto/", "https://vm.tiktok.com/ZM2/", "https://evil.com/x"]);
  });
  it("link do produto só https do TikTok", () => {
    expect(safeTikTokProductUrl("https://shop.tiktok.com/view/product/123?region=BR")).toContain("shop.tiktok.com");
    expect(safeTikTokProductUrl("http://vm.tiktok.com/x")).toBeNull();
    expect(safeTikTokProductUrl("https://tiktok.com.evil.com/x")).toBeNull();
    expect(safeTikTokProductUrl("https://user:p@vm.tiktok.com/x")).toBeNull();
    expect(safeTikTokProductUrl("https://vm.tiktok.com:8443/x")).toBeNull();
    expect(safeTikTokProductUrl("javascript:alert(1)")).toBeNull();
  });
  it("splitLinks mantém repetidos quando pedido (dois vídeos com o mesmo produto)", () => {
    expect(splitLinks("a\nb\na", false)).toEqual(["a", "b", "a"]);
  });
});

describe("viralSearchTerm", () => {
  it("tira o que quebra o filtro or do PostgREST", () => {
    expect(viralSearchTerm('fone, (bluetooth) "pro" 50%_*\\x:y')).toBe("fone bluetooth pro 50 x y");
    expect(viralSearchTerm("  air   fryer ")).toBe("air fryer");
    expect(viralSearchTerm(",,()")).toBe("");
  });
});

describe("oEmbed com motivo", async () => {
  const { fetchTikTokOembedResult } = await import("@/lib/viral/tiktok-fetch");
  const ok = { title: "Vídeo", author_unique_id: "loja", thumbnail_url: "https://p16.tiktokcdn.com/a.jpg" };
  const resp = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status });

  it("sem o @: tenta o link como veio e depois o canônico", async () => {
    const urls: string[] = [];
    const f = async (u: string) => {
      urls.push(decodeURIComponent(u.split("url=")[1]));
      return urls.length === 1 ? resp(400) : resp(200, ok);
    };
    const r = await fetchTikTokOembedResult("7716973581699124500", null, f as unknown as typeof fetch);
    expect(r.meta?.handle).toBe("loja");
    expect(urls).toEqual(["https://www.tiktok.com/video/7716973581699124500", "https://www.tiktok.com/@tiktok/video/7716973581699124500"]);
  });

  it("bloqueio do TikTok para na hora e devolve o código", async () => {
    let calls = 0;
    const f = async () => {
      calls++;
      return resp(403);
    };
    const r = await fetchTikTokOembedResult("7716973581699124500", null, f as unknown as typeof fetch);
    expect(r).toEqual({ meta: null, reason: 403 });
    expect(calls).toBe(1);
  });

  it("não achou nos dois formatos: devolve o último código", async () => {
    const f = async () => resp(404);
    expect(await fetchTikTokOembedResult("7716973581699124500", null, f as unknown as typeof fetch)).toEqual({ meta: null, reason: 404 });
  });

  it("pega o @ do author_url quando falta o author_unique_id", () => {
    expect(parseTikTokOembed({ title: "x", author_url: "https://www.tiktok.com/@loja.boa" })?.handle).toBe("loja.boa");
    expect(parseTikTokOembed({ title: "x", author_url: "https://evil.com/@loja" })?.handle).toBeNull();
  });
});
