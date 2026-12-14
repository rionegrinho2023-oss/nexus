import { describe, expect, it } from "vitest";
import { isAdminPath, isAuthPath, isProtectedPath, safeNextPath } from "@/lib/auth/paths";
import { changePasswordSchema, fullNameSchema, passwordSchema, projectSchema, signUpSchema } from "@/lib/validation/auth";
import { isUuid } from "@/lib/utils";

describe("safeNextPath (evita redirecionar para sites externos)", () => {
  it.each(["/dashboard", "/projetos?x=1", "/admin/usuarios#a"])("aceita caminho interno %s", (p) => {
    expect(safeNextPath(p)).toBe(p);
  });
  it.each([
    "https://evil.com",
    "//evil.com",
    "/\\evil.com",
    "javascript:alert(1)",
    "evil.com",
    "/ok\u0000",
    "/a\\b",
    "",
    null,
    undefined,
    123,
    "/" + "a".repeat(600),
  ])("rejeita %s", (p) => {
    expect(safeNextPath(p)).toBe("/dashboard");
  });
});

describe("rotas", () => {
  it("protege as áreas logadas e o admin", () => {
    expect(isProtectedPath("/dashboard")).toBe(true);
    expect(isProtectedPath("/admin/usuarios")).toBe(true);
    expect(isProtectedPath("/redefinir-senha")).toBe(true);
    expect(isProtectedPath("/")).toBe(false);
    expect(isProtectedPath("/dashboardx")).toBe(false);
    expect(isAdminPath("/admin")).toBe(true);
    expect(isAdminPath("/administrar")).toBe(false);
    expect(isAuthPath("/login")).toBe(true);
  });
});

describe("validação", () => {
  it("senha exige 8+ caracteres com letra e número, até 72", () => {
    expect(passwordSchema.safeParse("abc12345").success).toBe(true);
    expect(passwordSchema.safeParse("abcdefgh").success).toBe(false);
    expect(passwordSchema.safeParse("12345678").success).toBe(false);
    expect(passwordSchema.safeParse("a1").success).toBe(false);
    expect(passwordSchema.safeParse("a1".repeat(40)).success).toBe(false);
  });

  it("cadastro confere senhas e ignora plano inválido", () => {
    const base = { fullName: "Ana Lima", email: " ANA@Exemplo.com ", password: "abc12345", confirmPassword: "abc12345" };
    const ok = signUpSchema.parse({ ...base, plan: "hacker" });
    expect(ok.email).toBe("ana@exemplo.com");
    expect(ok.plan).toBeUndefined();
    expect(signUpSchema.parse({ ...base, plan: "plus" }).plan).toBe("plus");
    expect(signUpSchema.safeParse({ ...base, confirmPassword: "outra123" }).success).toBe(false);
  });

  it("cadastro não aceita campo de papel (admin) vindo do formulário", () => {
    const parsed = signUpSchema.parse({ fullName: "Ana", email: "a@b.co", password: "abc12345", confirmPassword: "abc12345", role: "admin" });
    expect("role" in parsed).toBe(false);
  });

  it("nome recusa marcação HTML", () => {
    expect(fullNameSchema.safeParse("<script>").success).toBe(false);
    expect(fullNameSchema.safeParse("José da Silva").success).toBe(true);
  });

  it("troca de senha exige senha nova diferente", () => {
    expect(changePasswordSchema.safeParse({ currentPassword: "abc12345", password: "abc12345", confirmPassword: "abc12345" }).success).toBe(false);
    expect(changePasswordSchema.safeParse({ currentPassword: "abc12345", password: "xyz98765", confirmPassword: "xyz98765" }).success).toBe(true);
  });

  it("projeto valida tamanho", () => {
    expect(projectSchema.safeParse({ name: "  " }).success).toBe(false);
    expect(projectSchema.safeParse({ name: "x".repeat(121) }).success).toBe(false);
    expect(projectSchema.parse({ name: " Fones " }).name).toBe("Fones");
  });

  it("isUuid", () => {
    expect(isUuid("3f2504e0-4f89-11d3-9a0c-0305e82c3301")).toBe(true);
    expect(isUuid("1; drop table")).toBe(false);
  });
});
