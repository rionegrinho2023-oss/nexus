import { describe, expect, it } from "vitest";
import { centsToInput, commissionPercent, parseBRLToCents } from "@/lib/money";
import { slugify } from "@/lib/slug";
import {
  affiliateLinkSchema,
  categorySchema,
  escapeLike,
  firstParams,
  isHttpsUrl,
  marketplaceFiltersSchema,
  materialSchema,
  productSchema,
  videoSchema,
} from "@/lib/validation/catalog";

describe("dinheiro", () => {
  it.each([
    ["129,90", 12990],
    ["1.299,90", 129990],
    ["R$ 49", 4900],
    ["129.90", 12990],
    ["0", 0],
  ])("%s → %i centavos", (input, cents) => expect(parseBRLToCents(input)).toBe(cents));

  it.each(["", "abc", "-10", "1,2,3", "12,345", "99999999999", null])("rejeita %s", (input) => expect(parseBRLToCents(input)).toBeNull());

  it("formata e calcula porcentagem", () => {
    expect(centsToInput(129990)).toBe("1299,90");
    expect(commissionPercent(10000, 3750)).toBe(37.5);
    expect(commissionPercent(0, 10)).toBe(0);
  });
});

describe("slug", () => {
  it("remove acentos e símbolos", () => {
    expect(slugify("Fone Bluetooth — Ação & Promoção!")).toBe("fone-bluetooth-acao-promocao");
    expect(slugify("  ---  ")).toBe("");
  });
});

describe("links", () => {
  it("aceita só https sem usuário/senha", () => {
    expect(isHttpsUrl("https://go.hotmart.com/abc")).toBe(true);
    expect(isHttpsUrl("http://site.com")).toBe(false);
    expect(isHttpsUrl("javascript:alert(1)")).toBe(false);
    expect(isHttpsUrl("data:text/html,x")).toBe(false);
    expect(isHttpsUrl("https://user:pass@site.com")).toBe(false);
  });

  it("link de afiliado exige https", () => {
    expect(affiliateLinkSchema.safeParse({ url: "https://kiwify.app/x" }).success).toBe(true);
    expect(affiliateLinkSchema.safeParse({ url: "http://kiwify.app/x" }).success).toBe(false);
    expect(affiliateLinkSchema.safeParse({ url: "" }).success).toBe(false);
  });
});

describe("produto", () => {
  const base = {
    name: "Curso de Tráfego",
    slug: "",
    categoryId: "",
    description: "",
    imageUrl: "",
    affiliateProgramUrl: "",
    price: "197,00",
    commission: "98,50",
    platform: "Hotmart",
    productType: "digital",
  };

  it("gera slug, converte valores e trata checkbox", () => {
    const r = productSchema.parse({ ...base, isPublished: "on" });
    expect(r).toMatchObject({ slug: "curso-de-trafego", price: 19700, commission: 9850, isPublished: true, isDemo: false, categoryId: null, imageUrl: null });
  });

  it("comissão não pode passar do preço", () => {
    const r = productSchema.safeParse({ ...base, commission: "300" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].path).toEqual(["commission"]);
  });

  it("rejeita imagem http e plataforma desconhecida", () => {
    expect(productSchema.safeParse({ ...base, imageUrl: "http://x.com/a.png" }).success).toBe(false);
    expect(productSchema.safeParse({ ...base, platform: "Inventada" }).success).toBe(false);
  });
});

describe("categoria, vídeo e material", () => {
  it("categoria gera slug", () => {
    expect(categorySchema.parse({ name: "Saúde & Bem-estar", sortOrder: "3" })).toMatchObject({ slug: "saude-bem-estar", sortOrder: 3 });
  });

  it("vídeo converte duração e exige link", () => {
    const ok = videoSchema.parse({ title: "Review", videoUrl: "https://cdn.x.com/v.mp4", thumbnailUrl: "", durationSeconds: "1:30", format: "vertical" });
    expect(ok.durationSeconds).toBe(90);
    expect(videoSchema.parse({ title: "Review", videoUrl: "https://cdn.x.com/v.mp4", thumbnailUrl: "", durationSeconds: "45" }).durationSeconds).toBe(45);
    expect(videoSchema.safeParse({ title: "Review", videoUrl: "", thumbnailUrl: "", durationSeconds: "" }).success).toBe(false);
    expect(videoSchema.safeParse({ title: "Review", videoUrl: "https://a.com", thumbnailUrl: "", durationSeconds: "1m30" }).success).toBe(false);
  });

  it("material exige tipo válido e link https", () => {
    expect(materialSchema.safeParse({ title: "Banner", kind: "imagem", fileUrl: "https://a.com/b.png" }).success).toBe(true);
    expect(materialSchema.safeParse({ title: "Banner", kind: "exe", fileUrl: "https://a.com/b.exe" }).success).toBe(false);
  });
});

describe("filtros do marketplace", () => {
  it("valores inválidos viram padrão", () => {
    const f = marketplaceFiltersSchema.parse(firstParams({ ordenar: "hack", pagina: "-3", tipo: "x", categoria: "../etc", q: ["fone", "outro"] }));
    expect(f).toMatchObject({ ordenar: "populares", pagina: 1, tipo: undefined, categoria: undefined, q: "fone" });
  });

  it("escapa curingas da busca", () => {
    expect(escapeLike("100%_off*")).toBe("100\\%\\_off");
  });
});
