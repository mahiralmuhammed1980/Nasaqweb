/**
 * كوكي `consent` لموافقة كوكيز التحليل (SPEC §8.1).
 * القيمة JSON: { v: رقم إصدار السياسة, analytics: boolean }. عند رفع الإصدار يُسأل الزائر من جديد.
 * الكوكي مقروء من المتصفح عمداً (ليس HttpOnly) لأن شريط الموافقة وPostHog يعملان في المتصفح.
 */
export const CONSENT_COOKIE = "consent";
export const COOKIE_POLICY_VERSION = 1;
const MAX_AGE_SECONDS = 60 * 60 * 24 * 365; // 12 شهراً

export type CookieChoice = { analytics: boolean };

/** القرار المحفوظ، أو null إن لم يُسأل الزائر بعد (أو تغيّر إصدار السياسة أو فسد الكوكي). */
export function readConsentChoice(cookieHeader: string): CookieChoice | null {
  const match = /(?:^|;\s*)consent=([^;]*)/.exec(cookieHeader);
  if (!match?.[1]) return null;
  try {
    const value = JSON.parse(decodeURIComponent(match[1])) as {
      v?: unknown;
      analytics?: unknown;
    };
    if (value === null || typeof value !== "object") return null;
    if (value.v !== COOKIE_POLICY_VERSION) return null;
    if (typeof value.analytics !== "boolean") return null;
    return { analytics: value.analytics };
  } catch {
    return null;
  }
}

/** هل وافق الزائر على كوكيز التحليل؟ (لا قرار = لا موافقة) */
export function readAnalyticsConsent(cookieHeader: string): boolean {
  return readConsentChoice(cookieHeader)?.analytics === true;
}

/** سلسلة Set-Cookie لـ document.cookie */
export function serializeConsentCookie(choice: CookieChoice): string {
  const value = encodeURIComponent(
    JSON.stringify({ v: COOKIE_POLICY_VERSION, analytics: choice.analytics }),
  );
  const secure =
    typeof location !== "undefined" && location.protocol === "https:"
      ? "; Secure"
      : "";
  return `${CONSENT_COOKIE}=${value}; Path=/; Max-Age=${MAX_AGE_SECONDS}; SameSite=Lax${secure}`;
}
