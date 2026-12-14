"use client";

import { ConfirmButton } from "@/components/app/confirm-button";
import { setUserRoleAction } from "../actions";

export function RoleControl({ userId, email, role, isSelf }: { userId: string; email: string; role: "user" | "admin"; isSelf: boolean }) {
  if (isSelf) return <span className="text-xs text-muted">Você</span>;
  const next = role === "admin" ? "user" : "admin";
  return (
    <ConfirmButton
      trigger={role === "admin" ? "Remover admin" : "Tornar admin"}
      triggerLabel={role === "admin" ? `Remover admin de ${email}` : `Tornar ${email} admin`}
      triggerClassName="rounded-full border border-line-strong px-3 py-1 text-xs text-ink-soft hover:border-brand/50 hover:text-ink"
      title={role === "admin" ? "Remover acesso de admin?" : "Dar acesso de admin?"}
      description={
        role === "admin" ? (
          <>
            <strong className="text-ink">{email}</strong> deixa de acessar o painel admin.
          </>
        ) : (
          <>
            <strong className="text-ink">{email}</strong> vai poder ver todos os usuários e mudar papéis. A ação fica registrada.
          </>
        )
      }
      confirmLabel={role === "admin" ? "Remover" : "Tornar admin"}
      danger={role !== "admin"}
      onConfirm={() => setUserRoleAction(userId, next)}
    />
  );
}
