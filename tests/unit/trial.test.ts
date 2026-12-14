import { describe, expect, it } from "vitest";
import { allowanceForInvoice, invoiceRefillsCredits, isLiveStatus } from "@/lib/billing/map";
import { PLANS, TRIAL_DAYS, TRIAL_VIDEOS } from "@/config/plans";

describe("teste grátis", () => {
  it("é de 7 dias e libera poucos vídeos", () => {
    expect(TRIAL_DAYS).toBe(7);
    expect(TRIAL_VIDEOS).toBeLessThan(Math.min(...PLANS.map((p) => p.videoGenerationsPerMonth)));
  });

  it("fatura do teste libera só os vídeos do teste; a primeira paga libera o plano inteiro", () => {
    expect(allowanceForInvoice("trialing", 35, TRIAL_VIDEOS)).toEqual({ target: TRIAL_VIDEOS, trial: true });
    expect(allowanceForInvoice("active", 35, TRIAL_VIDEOS)).toEqual({ target: 35, trial: false });
    expect(allowanceForInvoice("trialing", 1, TRIAL_VIDEOS).target).toBe(1);
    expect(invoiceRefillsCredits("subscription_cycle")).toBe(true);
  });

  it("acesso vale durante o teste e acaba se não houver pagamento", () => {
    const now = Date.now();
    expect(isLiveStatus("trialing", new Date(now + 86_400_000).toISOString(), now)).toBe(true);
    expect(isLiveStatus("canceled", new Date(now + 86_400_000).toISOString(), now)).toBe(false);
  });
});
