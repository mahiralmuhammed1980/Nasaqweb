"use server";

import { headers } from "next/headers";
import { getClientIp, hashIp } from "@/lib/request-meta";
import { verifyConfirmToken } from "@/lib/unsubscribe-token";
import { confirmConsent } from "@/server/consent";

export type ConfirmConsentResult =
  | { ok: true; already: boolean }
  | { ok: false; error: "INVALID" | "NOT_PENDING" | "FAILED" };

/**
 * تأكيد الموافقة التسويقية بالبريد (double opt-in): الرابط موقّع وينتهي بعد 30 يوماً.
 * لا نُعدّل أي سجل: نُضيف سجلاً جديداً granted+verified. إن انسحب صاحبها بعد الطلب فلا نُعيدها.
 */
export async function confirmMarketingConsent(
  token: string,
): Promise<ConfirmConsentResult> {
  const identity = verifyConfirmToken(typeof token === "string" ? token : "");
  if (!identity) return { ok: false, error: "INVALID" };
  try {
    const h = await headers();
    const result = await confirmConsent({
      channel: "EMAIL",
      email: identity.email,
      source: "EMAIL_CONFIRMATION",
      consentText: "Confirmed via email link",
      ipHash: hashIp(getClientIp(h)),
      userAgent: h.get("user-agent")?.slice(0, 300) ?? null,
    });
    if (result === "NOT_PENDING") return { ok: false, error: "NOT_PENDING" };
    return { ok: true, already: result === "ALREADY" };
  } catch (error) {
    console.error(
      "[consent] confirm failed",
      error instanceof Error ? error.name : "unknown",
    );
    return { ok: false, error: "FAILED" };
  }
}
