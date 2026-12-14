import { describe, expect, it } from "vitest";
import { isShortTikTokUrl, parseTikTokUrl, tiktokPlayerUrl } from "@/lib/viral/tiktok";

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
