import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

export type AuditAction = "create" | "update" | "delete" | "restore" | "purge" | "export" | "invite" | "revoke";
export type AuditEntity = "patient" | "daily_note" | "hourly_note" | "medication" | "appointment" | "dose" | "record" | "stock" | "report_link" | "account" | "member" | "medication_list" | "exam";

/**
 * Faz a escrita e o registro de auditoria na mesma transação: ou os dois acontecem,
 * ou nenhum. O registro leva só quem, quando, o tipo e o id. Nunca o conteúdo.
 */
export function audited<T extends { id: string }>(
  userId: string,
  action: AuditAction,
  entity: AuditEntity,
  write: (tx: Prisma.TransactionClient) => Promise<T>
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    const record = await write(tx);
    await tx.auditLog.create({ data: { userId, action, entity, entityId: record.id } });
    return record;
  });
}
