import type { z } from "zod";
import { writeAudit } from "@/server/audit";
import {
  ForbiddenError,
  UnauthorizedError,
  requireAdmin,
  type SessionUser,
} from "@/lib/auth/guards";

/** خطأ متوقع من معالج الفعل يُعاد للواجهة برمزه (مثل SLUG_TAKEN). */
export class ActionError extends Error {
  constructor(public readonly code: string) {
    super(code);
    this.name = "ActionError";
  }
}

export type AuditSpec = { action: string; entity: string };

/** معرّف الكيان من المدخلات أو من نتيجة المعالج (إن كان فيها id نصي). */
function entityIdOf(input: unknown, result: unknown): string | null {
  for (const source of [input, result]) {
    if (typeof source === "object" && source !== null && "id" in source) {
      const id = (source as { id: unknown }).id;
      if (typeof id === "string") return id;
    }
  }
  return null;
}

export type ActionResult<T> =
  { ok: true; data: T } | { ok: false; error: string };

/**
 * غلاف لكل Server Action إداري: التحقق بـ Zod ثم فحص صلاحية ADMIN داخل الدالة نفسها.
 * المعالج لا يُستدعى أبداً لغير المدير.
 */
export function adminAction<S extends z.ZodType, R>(
  schema: S,
  handler: (input: z.infer<S>, ctx: { admin: SessionUser }) => Promise<R>,
  audit?: AuditSpec,
) {
  return async (raw: unknown): Promise<ActionResult<R>> => {
    const parsed = schema.safeParse(raw);
    if (!parsed.success) return { ok: false, error: "VALIDATION" };
    try {
      const admin = await requireAdmin();
      const data = await handler(parsed.data, { admin });
      if (audit) {
        // أسماء الحقول فقط: لا قيم (قد تحمل بيانات شخصية أو نصوصاً طويلة)
        const fields =
          typeof parsed.data === "object" && parsed.data !== null
            ? Object.keys(parsed.data)
            : [];
        await writeAudit({
          adminId: admin.id,
          action: audit.action,
          entity: audit.entity,
          entityId: entityIdOf(parsed.data, data),
          diff: { fields },
        });
      }
      return { ok: true, data };
    } catch (error) {
      if (error instanceof UnauthorizedError)
        return { ok: false, error: "UNAUTHORIZED" };
      if (error instanceof ActionError) return { ok: false, error: error.code };
      if (error instanceof ForbiddenError)
        return { ok: false, error: "FORBIDDEN" };
      console.error(
        "[admin-action] failed",
        error instanceof Error ? error.name : "unknown",
      );
      return { ok: false, error: "FAILED" };
    }
  };
}
