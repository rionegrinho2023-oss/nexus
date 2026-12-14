import { describe, expect, it } from "vitest";
import { normalizeSupabaseUrl } from "@/lib/supabase/config";

describe("normalizeSupabaseUrl", () => {
  it("mantém a origem do projeto", () => {
    expect(normalizeSupabaseUrl("https://abc.supabase.co")).toBe("https://abc.supabase.co");
  });
  it("remove caminho colado por engano e barra final", () => {
    expect(normalizeSupabaseUrl("https://abc.supabase.co/rest/v1/")).toBe("https://abc.supabase.co");
    expect(normalizeSupabaseUrl(" https://abc.supabase.co/ ")).toBe("https://abc.supabase.co");
  });
  it("recusa valores inválidos ou inseguros", () => {
    expect(normalizeSupabaseUrl(undefined)).toBeNull();
    expect(normalizeSupabaseUrl("")).toBeNull();
    expect(normalizeSupabaseUrl("abc.supabase.co")).toBeNull();
    expect(normalizeSupabaseUrl("http://abc.supabase.co")).toBeNull();
    expect(normalizeSupabaseUrl("https://user:pw@abc.supabase.co")).toBeNull();
  });
  it("aceita http só no ambiente local", () => {
    expect(normalizeSupabaseUrl("http://127.0.0.1:54321")).toBe("http://127.0.0.1:54321");
  });
});
