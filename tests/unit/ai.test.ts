import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { studioSchema, autopilotSchema, productCopySchema, campaignStatusSchema } = await import("@/lib/validation/ai");
const { sanitizePlan, autopilotOutputSchema, studioOutputSchema } = await import("@/lib/ai/prompts");

const UUID = "3f2b8c1e-4a5d-4e6f-9a7b-1c2d3e4f5a6b";

describe("studioSchema", () => {
  it("aceita produto sem descrição", () => {
    const r = studioSchema.safeParse({ kind: "legenda", productId: UUID, tone: "descontraido", variations: "3" });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.variations).toBe(3);
  });
  it("exige produto ou descrição com 10+ letras", () => {
    expect(studioSchema.safeParse({ kind: "legenda", productId: "", about: "curto", tone: "descontraido", variations: 1 }).success).toBe(false);
    expect(studioSchema.safeParse({ kind: "legenda", productId: "", about: "Curso de inglês para iniciantes", tone: "descontraido", variations: 1 }).success).toBe(true);
  });
  it("recusa tipo, tom e variações inválidos", () => {
    expect(studioSchema.safeParse({ kind: "x", productId: UUID, tone: "descontraido", variations: 1 }).success).toBe(false);
    expect(studioSchema.safeParse({ kind: "legenda", productId: UUID, tone: "x", variations: 1 }).success).toBe(false);
    expect(studioSchema.safeParse({ kind: "legenda", productId: UUID, tone: "descontraido", variations: 6 }).success).toBe(false);
  });
  it("limita tamanho do texto", () => {
    expect(studioSchema.safeParse({ kind: "legenda", about: "a".repeat(1501), tone: "descontraido", variations: 1, productId: "" }).success).toBe(false);
  });
});

describe("autopilotSchema", () => {
  const base = { productId: UUID, goal: "vendas", channels: ["Instagram"], days: "7" };
  it("aceita entrada válida", () => {
    const r = autopilotSchema.safeParse(base);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.days).toBe(7);
  });
  it("recusa sem canal, canal desconhecido ou duração fora da lista", () => {
    expect(autopilotSchema.safeParse({ ...base, channels: [] }).success).toBe(false);
    expect(autopilotSchema.safeParse({ ...base, channels: ["Orkut"] }).success).toBe(false);
    expect(autopilotSchema.safeParse({ ...base, days: 30 }).success).toBe(false);
    expect(autopilotSchema.safeParse({ ...base, productId: "abc" }).success).toBe(false);
  });
});

describe("productCopySchema e status", () => {
  it("exige nome", () => {
    expect(productCopySchema.safeParse({ name: "" }).success).toBe(false);
    expect(productCopySchema.safeParse({ name: "Curso X" }).success).toBe(true);
  });
  it("status de campanha", () => {
    expect(campaignStatusSchema.safeParse("active").success).toBe(true);
    expect(campaignStatusSchema.safeParse("deleted").success).toBe(false);
  });
});

describe("sanitizePlan", () => {
  const input = autopilotSchema.parse({ productId: UUID, goal: "vendas", channels: ["Instagram", "WhatsApp"], days: 3 });
  const post = (dia: number, canal: string) => ({ dia, canal, formato: "Reels", horario: "19:00", titulo: "T", texto: "x".repeat(3000) });

  it("remove dias fora do período, ordena, troca canal não escolhido e corta textos", () => {
    const plan = autopilotOutputSchema.parse({
      nome: "",
      resumo: "r",
      posts: [post(3, "TikTok"), post(1, "Instagram"), post(9, "Instagram"), post(0, "WhatsApp"), post(2, "Inventado")],
      dicas: ["a", "b", "c", "d", "e"],
    });
    const out = sanitizePlan(plan, input, 10);
    expect(out.nome).toBe("Campanha");
    expect(out.posts.map((p) => p.dia)).toEqual([1, 2, 3]);
    expect(out.posts.every((p) => input.channels.includes(p.canal as never))).toBe(true);
    expect(out.posts[0].texto.length).toBe(2500);
    expect(out.dicas).toHaveLength(4);
  });
  it("respeita o máximo de posts", () => {
    const plan = autopilotOutputSchema.parse({ nome: "C", resumo: "", posts: [post(1, "Instagram"), post(2, "Instagram"), post(3, "Instagram")], dicas: [] });
    expect(sanitizePlan(plan, input, 2).posts).toHaveLength(2);
  });
});

describe("formato de saída do Studio", () => {
  it("valida estrutura", () => {
    expect(studioOutputSchema.safeParse({ variacoes: [{ titulo: "a", texto: "b" }], hashtags: [], dica: "" }).success).toBe(true);
    expect(studioOutputSchema.safeParse({ variacoes: "x" }).success).toBe(false);
  });
});
