import { describe, expect, it, vi } from "vitest";
import * as z from "zod/v4";

vi.mock("server-only", () => ({}));

const { isFalQueueUrl, isSafeHttpsUrl, videoStoragePath, isTimedOut, defaultVideoPrompt, startErrorMessage, VIDEO_TIMEOUT_MS } = await import("@/lib/video/rules");
const { videoSchema } = await import("@/lib/validation/video");
const { parseOllamaContent } = await import("@/lib/ai/claude");

describe("regras do vídeo de IA", () => {
  it("chave só vai para a fila do fal.ai", () => {
    expect(isFalQueueUrl("https://queue.fal.run/fal-ai/x/requests/1/status")).toBe(true);
    expect(isFalQueueUrl("http://queue.fal.run/x")).toBe(false);
    expect(isFalQueueUrl("https://queue.fal.run.evil.com/x")).toBe(false);
    expect(isFalQueueUrl("https://user:pw@queue.fal.run/x")).toBe(false);
    expect(isFalQueueUrl(42)).toBe(false);
  });

  it("download só de https público", () => {
    expect(isSafeHttpsUrl("https://v3.fal.media/files/a.mp4")).toBe(true);
    for (const bad of [
      "http://v3.fal.media/a.mp4",
      "https://127.0.0.1/a.mp4",
      "https://169.254.169.254/latest",
      "https://[::1]/a.mp4",
      "https://localhost/a.mp4",
      "https://db.internal/a.mp4",
      "https://intranet/a.mp4",
      "https://x.com:8443/a.mp4",
      "https://a:b@x.com/a.mp4",
    ]) {
      expect(isSafeHttpsUrl(bad), bad).toBe(false);
    }
  });

  it("caminho no Storage é pasta do dono", () => {
    expect(videoStoragePath("u", "v")).toBe("u/v.mp4");
  });

  it("pedido parado por mais de 30 minutos expira", () => {
    const now = Date.now();
    expect(isTimedOut(new Date(now - VIDEO_TIMEOUT_MS - 1000).toISOString(), now)).toBe(true);
    expect(isTimedOut(new Date(now - 60_000).toISOString(), now)).toBe(false);
  });

  it("roteiro padrão cita o produto e pede para não alterá-lo", () => {
    expect(defaultVideoPrompt("Fone X")).toContain('"Fone X"');
    expect(defaultVideoPrompt()).toContain("produto da imagem");
    expect(defaultVideoPrompt("Fone")).toContain("Não altere");
  });

  it("erros do banco viram mensagens claras", () => {
    expect(startErrorMessage("insufficient_credits")).toMatch(/não tem vídeos/);
    expect(startErrorMessage("too_many_pending")).toMatch(/3 vídeos/);
    expect(startErrorMessage(undefined)).toMatch(/Tente de novo/);
  });

  it("formulário valida duração, link e texto", () => {
    const ok = videoSchema.safeParse({ productId: "", imageUrl: "https://a.com/x.jpg", prompt: "girando", duration: "10" });
    expect(ok.success && ok.data.duration).toBe(10);
    expect(videoSchema.safeParse({ productId: "", imageUrl: "", prompt: "girando", duration: "7" }).success).toBe(false);
    expect(videoSchema.safeParse({ productId: "", imageUrl: "javascript:alert(1)", prompt: "girando", duration: "5" }).success).toBe(false);
    expect(videoSchema.safeParse({ productId: "abc", imageUrl: "", prompt: "girando", duration: "5" }).success).toBe(false);
    expect(videoSchema.safeParse({ productId: "", imageUrl: "", prompt: "a", duration: "5" }).success).toBe(false);
  });
});

describe("resposta da Ollama", () => {
  const schema = z.object({ titulo: z.string() });
  it("aceita JSON válido no formato pedido", () => {
    expect(parseOllamaContent(schema, '{"titulo":"Oi"}')).toEqual({ ok: true, data: { titulo: "Oi" } });
  });
  it("recusa texto solto, JSON quebrado ou formato errado", () => {
    expect(parseOllamaContent(schema, "olá").ok).toBe(false);
    expect(parseOllamaContent(schema, '{"titulo":1}').ok).toBe(false);
    expect(parseOllamaContent(schema, "").ok).toBe(false);
    expect(parseOllamaContent(schema, undefined).ok).toBe(false);
  });
});
