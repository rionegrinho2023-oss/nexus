import { describe, expect, it, vi } from "vitest";
import { extractTikTokVideo, isShortTikTokUrl, parseTikTokOembed, parseTikTokUrl, productNameFromCaption, productSlug, safeTikTokUrl, splitLinks, tiktokPlayerUrl } from "@/lib/viral/tiktok";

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
