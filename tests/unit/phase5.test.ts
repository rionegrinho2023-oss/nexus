import { describe, expect, it } from "vitest";
import { clampPeriod, conversionRate, fillDays, isValidSaleDate, totals } from "@/lib/analytics";
import { invoiceRefillsCredits, isLiveStatus, mapStripeStatus, planFromPrice } from "@/lib/billing/map";
import { pickLeader } from "@/lib/lab";
import { CODE_RE, generateCode, isLikelyBot } from "@/lib/tracking";

describe("tracking", () => {
  it("gera códigos de 10 caracteres alfanuméricos e distintos", () => {
    const codes = new Set(Array.from({ length: 500 }, () => generateCode()));
    expect(codes.size).toBe(500);
    for (const c of codes) expect(CODE_RE.test(c)).toBe(true);
  });
  it("reconhece robôs e pré-visualizações", () => {
    expect(isLikelyBot("facebookexternalhit/1.1")).toBe(true);
    expect(isLikelyBot("WhatsApp/2.23.20.0")).toBe(true);
    expect(isLikelyBot("Googlebot/2.1")).toBe(true);
    expect(isLikelyBot("curl/8.0")).toBe(true);
    expect(isLikelyBot(null)).toBe(true);
    expect(isLikelyBot("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148")).toBe(false);
  });
});

describe("billing map", () => {
  it("traduz status do Stripe", () => {
    expect(mapStripeStatus("active")).toBe("active");
    expect(mapStripeStatus("unpaid")).toBe("past_due");
    expect(mapStripeStatus("incomplete_expired")).toBe("canceled");
  });
  it("descobre o plano pelo preço", () => {
    const prices = { pro: "price_pro", plus: "price_plus" };
    expect(planFromPrice("price_pro", prices)).toBe("pro");
    expect(planFromPrice("price_plus", prices)).toBe("plus");
    expect(planFromPrice("price_x", prices)).toBeNull();
  });
  it("assinatura viva considera status e fim do período", () => {
    const now = Date.parse("2026-12-14T12:00:00Z");
    expect(isLiveStatus("active", "2027-01-14T00:00:00Z", now)).toBe(true);
    expect(isLiveStatus("canceled", "2027-01-14T00:00:00Z", now)).toBe(false);
    expect(isLiveStatus("active", "2026-11-01T00:00:00Z", now)).toBe(false);
  });
  it("só faturas de ciclo, criação e troca recarregam vídeos", () => {
    expect(invoiceRefillsCredits("subscription_cycle")).toBe(true);
    expect(invoiceRefillsCredits("subscription_create")).toBe(true);
    expect(invoiceRefillsCredits("manual")).toBe(false);
  });
});

describe("analytics", () => {
  it("completa os dias vazios e soma", () => {
    const pts = fillDays([{ day: "2026-12-13", clicks: "10", conversions: "1", revenue_cents: "4790" }], 3, "2026-12-14");
    expect(pts.map((p) => p.day)).toEqual(["2026-12-12", "2026-12-13", "2026-12-14"]);
    expect(totals(pts)).toEqual({ clicks: 10, conversions: 1, revenueCents: 4790, rate: 10 });
  });
  it("taxa de conversão sem cliques é nula", () => {
    expect(conversionRate(3, 0)).toBeNull();
    expect(conversionRate(1, 3)).toBe(33.3);
  });
  it("limita o período ao plano", () => {
    expect(clampPeriod("90", 30)).toBe(30);
    expect(clampPeriod("30", 7)).toBe(7);
    expect(clampPeriod("abc", 90)).toBe(7);
    expect(clampPeriod("90", 90)).toBe(90);
  });
  it("valida a data da venda", () => {
    expect(isValidSaleDate("2026-12-14", "2026-12-14")).toBe(true);
    expect(isValidSaleDate("2026-02-30", "2026-12-14")).toBe(false);
    expect(isValidSaleDate("2027-01-10", "2026-12-14")).toBe(false);
    expect(isValidSaleDate("2025-01-01", "2026-12-14")).toBe(false);
  });
});

describe("laboratório", () => {
  const v = (id: string, clicks: number, conversions = 0) => ({ id, title: id, clicks, conversions, revenueCents: 0 });
  it("sem líder com poucos dados", () => {
    expect(pickLeader([v("a", 29, 3), v("b", 100, 1)])).toBeNull();
  });
  it("líder pela taxa de vendas", () => {
    expect(pickLeader([v("a", 100, 5), v("b", 100, 2)])?.id).toBe("a");
  });
  it("sem líder em empate ou diferença pequena", () => {
    expect(pickLeader([v("a", 100, 5), v("b", 100, 5)])).toBeNull();
    expect(pickLeader([v("a", 105), v("b", 100)])).toBeNull();
  });
});
