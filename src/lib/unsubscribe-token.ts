import { createHmac, timingSafeEqual } from "node:crypto";

export type UnsubscribeIdentity = {
  email?: string;
  phone?: string;
  userId?: string;
  /** قناة واحدة أو كل القنوات (الافتراضي) */
  channel?: "EMAIL" | "WHATSAPP" | "SMS";
};

const PREFIX = "unsubscribe-v1";

function key(secret: string, prefix: string) {
  return createHmac("sha256", secret).update(prefix).digest();
}

function sign(payload: string, secret: string, prefix = PREFIX) {
  return createHmac("sha256", key(secret, prefix))
    .update(payload)
    .digest("base64url");
}

function getSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret)
    throw new Error("AUTH_SECRET is required to sign unsubscribe tokens");
  return secret;
}

/** توكن موقّع لرابط /unsubscribe/[token] (يعمل دون تسجيل دخول ولا ينتهي). */
export function createUnsubscribeToken(
  identity: UnsubscribeIdentity,
  secret = getSecret(),
): string {
  const clean: UnsubscribeIdentity = {};
  if (identity.email) clean.email = identity.email.trim().toLowerCase();
  if (identity.phone) clean.phone = identity.phone;
  if (identity.userId) clean.userId = identity.userId;
  if (identity.channel) clean.channel = identity.channel;
  const payload = Buffer.from(JSON.stringify(clean)).toString("base64url");
  return `${payload}.${sign(payload, secret)}`;
}

/** يعيد الهوية إن كان التوقيع سليماً، وإلا null. */
export function verifyUnsubscribeToken(
  token: string,
  secret = getSecret(),
): UnsubscribeIdentity | null {
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined) return null;
  const expected = Buffer.from(sign(payload, secret));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual))
    return null;
  try {
    const data = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as UnsubscribeIdentity;
    if (!data.email && !data.phone && !data.userId) return null;
    return data;
  } catch {
    return null;
  }
}

// ---- رمز تأكيد الموافقة التسويقية (double opt-in) ----
// بادئة اشتقاق مختلفة عن الإلغاء: رمز الإلغاء لا يصلح للتأكيد والعكس. ينتهي بعد 30 يوماً.
const CONFIRM_PREFIX = "confirm-consent-v1";
export const CONFIRM_TTL_MS = 30 * 24 * 3600 * 1000;

export function createConfirmToken(
  email: string,
  secret = getSecret(),
  now = Date.now(),
): string {
  const payload = Buffer.from(
    JSON.stringify({
      email: email.trim().toLowerCase(),
      exp: now + CONFIRM_TTL_MS,
    }),
  ).toString("base64url");
  return `${payload}.${sign(payload, secret, CONFIRM_PREFIX)}`;
}

/** يعيد البريد إن كان التوقيع سليماً والرمز لم ينتهِ، وإلا null. */
export function verifyConfirmToken(
  token: string,
  secret = getSecret(),
  now = Date.now(),
): { email: string } | null {
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra !== undefined) return null;
  const expected = Buffer.from(sign(payload, secret, CONFIRM_PREFIX));
  const actual = Buffer.from(signature);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual))
    return null;
  try {
    const data = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as { email?: unknown; exp?: unknown };
    if (typeof data.email !== "string" || !data.email) return null;
    if (typeof data.exp !== "number" || data.exp < now) return null;
    return { email: data.email };
  } catch {
    return null;
  }
}
