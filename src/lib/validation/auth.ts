import { z } from "zod";

export const emailSchema = z
  .string({ error: "Informe seu e-mail." })
  .trim()
  .toLowerCase()
  .max(254, "E-mail muito longo.")
  .pipe(z.email("E-mail inválido."));

/** Senha: 8–72 caracteres (limite do bcrypt), com letra e número. */
export const passwordSchema = z
  .string({ error: "Informe uma senha." })
  .min(8, "A senha precisa ter pelo menos 8 caracteres.")
  .max(72, "A senha pode ter no máximo 72 caracteres.")
  .regex(/[A-Za-z]/, "A senha precisa ter pelo menos uma letra.")
  .regex(/[0-9]/, "A senha precisa ter pelo menos um número.");

export const fullNameSchema = z
  .string({ error: "Informe seu nome." })
  .trim()
  .min(2, "Informe seu nome.")
  .max(80, "Nome muito longo.")
  .regex(/^[^<>{}]*$/, "O nome tem caracteres inválidos.");

export const planIntentSchema = z.enum(["pro", "plus"]).optional().catch(undefined);

export const signUpSchema = z
  .object({
    fullName: fullNameSchema,
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
    plan: planIntentSchema,
  })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "As senhas não conferem." });

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Informe sua senha.").max(72, "Senha inválida."),
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({ password: passwordSchema, confirmPassword: z.string() })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "As senhas não conferem." });

export const profileSchema = z.object({ fullName: fullNameSchema });

export const projectSchema = z.object({
  name: z.string().trim().min(1, "Dê um nome ao projeto.").max(120, "Nome muito longo."),
  description: z.string().trim().max(2000, "Descrição muito longa.").optional().default(""),
});

/** Estado devolvido pelas Server Actions dos formulários. */
export type FormState = {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

export function toFieldErrors(error: z.ZodError): FormState["fieldErrors"] {
  return z.flattenError(error).fieldErrors as FormState["fieldErrors"];
}

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Informe sua senha atual.").max(72, "Senha inválida."),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "As senhas não conferem." })
  .refine((d) => d.password !== d.currentPassword, { path: ["password"], message: "Use uma senha diferente da atual." });

/** Código de 6 dígitos do app autenticador (espaços são ignorados). */
export const mfaCodeSchema = z.object({
  code: z
    .string()
    .transform((v) => v.replace(/\s+/g, ""))
    .pipe(z.string().regex(/^\d{6}$/, "Digite os 6 números do app autenticador.")),
});

/** Excluir a conta: senha atual + digitar EXCLUIR (evita clique sem querer). */
export const deleteAccountSchema = z.object({
  currentPassword: z.string().min(1, "Informe sua senha.").max(72, "Senha inválida."),
  confirm: z.string().trim().refine((v) => v.toUpperCase() === "EXCLUIR", "Digite EXCLUIR para confirmar."),
});
