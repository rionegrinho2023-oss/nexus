import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const exchangeCodeForSession = vi.fn();
const verifyOtp = vi.fn();

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { exchangeCodeForSession, verifyOtp } }),
}));
vi.mock("@/lib/supabase/config", () => ({ isSupabaseConfigured: () => true }));

const { GET } = await import("@/app/auth/confirm/route");

const call = (query: string) => GET(new NextRequest(`https://nexus.test/auth/confirm?${query}`));
const target = (res: Response) => {
  const url = new URL(res.headers.get("location")!);
  return url.pathname + url.search;
};

describe("/auth/confirm", () => {
  beforeEach(() => {
    exchangeCodeForSession.mockReset();
    verifyOtp.mockReset();
  });

  it("aceita o code do modelo padrão e vai para o painel", async () => {
    exchangeCodeForSession.mockResolvedValue({ error: null });
    expect(target(await call("code=abc&next=/dashboard"))).toBe("/dashboard");
    expect(exchangeCodeForSession).toHaveBeenCalledWith("abc");
  });

  it("code de recuperação leva para redefinir a senha", async () => {
    exchangeCodeForSession.mockResolvedValue({ error: null });
    expect(target(await call("code=abc&next=/redefinir-senha"))).toBe("/redefinir-senha");
  });

  it("code aberto em outro navegador: conta confirmada, pede login", async () => {
    exchangeCodeForSession.mockResolvedValue({ error: { message: "x" } });
    expect(target(await call("code=abc&next=/dashboard"))).toBe("/login?erro=confirmado");
    expect(target(await call("code=abc&next=/redefinir-senha"))).toBe("/login?erro=recuperacao");
  });

  it("link vencido volta com erro", async () => {
    expect(target(await call("error=access_denied&error_code=otp_expired"))).toBe("/login?erro=link");
    expect(exchangeCodeForSession).not.toHaveBeenCalled();
  });

  it("mantém token_hash e bloqueia destino externo", async () => {
    verifyOtp.mockResolvedValue({ error: null });
    expect(target(await call("token_hash=t&type=signup&next=https://evil.example"))).toBe("/dashboard");
    expect(verifyOtp).toHaveBeenCalledWith({ type: "signup", token_hash: "t" });
  });

  it("sem code nem token volta com erro", async () => {
    expect(target(await call(""))).toBe("/login?erro=link");
  });
});
