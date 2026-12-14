/** O banco recusa quando o usuário passa de um limite (ver migração de endurecimento). */
export function isQuotaError(error: { message?: string } | null | undefined) {
  return Boolean(error?.message?.includes("quota_exceeded"));
}
