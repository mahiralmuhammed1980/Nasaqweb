import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";

/**
 * يكتب سجلاً في AuditLog. لا يرمي أبداً (الفعل الأصلي تمّ فعلاً)، ولا يقبل بيانات شخصية:
 * مرّر أسماء الحقول أو الأعداد فقط في diff.
 */
export async function writeAudit(entry: {
  adminId: string;
  action: string;
  entity: string;
  entityId?: string | null;
  diff?: Prisma.InputJsonValue;
}): Promise<void> {
  try {
    await db.auditLog.create({
      data: {
        adminId: entry.adminId,
        action: entry.action,
        entity: entry.entity,
        entityId: entry.entityId ?? null,
        diff: entry.diff,
      },
    });
  } catch (error) {
    console.error(
      "[audit] write failed",
      error instanceof Error ? error.name : "unknown",
    );
  }
}
