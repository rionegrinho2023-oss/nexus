import type { Metadata } from "next";
import { ResetForm } from "./reset-form";

export const metadata: Metadata = { title: "Nova senha" };

export default function ResetPasswordPage() {
  return (
    <>
      <h1 className="text-2xl font-bold">Criar nova senha</h1>
      <p className="mt-1 text-sm text-muted">Escolha uma senha nova para a sua conta.</p>
      <div className="mt-6">
        <ResetForm />
      </div>
    </>
  );
}
