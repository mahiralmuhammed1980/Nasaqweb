import {
  CONSENT_POLICY_VERSION,
  activeConsent,
  consentStatus,
  currentConsent,
  type ConsentChannelId,
} from "@/lib/consent";
import { isVerifiedEmailProvider } from "@/lib/auth/admin";
import { db } from "@/lib/db";
import type { UnsubscribeIdentity } from "@/lib/unsubscribe-token";

/** سجلات الموافقة لهوية: تطابق أي من البريد أو الهاتف أو معرّف المستخدم. */
async function recordsFor(identity: UnsubscribeIdentity) {
  const or = [
    ...(identity.email ? [{ email: identity.email }] : []),
    ...(identity.phone ? [{ phone: identity.phone }] : []),
    ...(identity.userId ? [{ userId: identity.userId }] : []),
  ];
  if (or.length === 0) return [];
  return db.consentRecord.findMany({
    where: { OR: or },
    select: { channel: true, granted: true, verified: true, createdAt: true },
  });
}

/** الحالة الحالية (آخر سجل لكل قناة، مؤكَّداً أو لا): تُستخدم للإلغاء. */
export async function consentStateFor(identity: UnsubscribeIdentity) {
  return currentConsent(await recordsFor(identity));
}

/** الموافقة السارية فعلاً (granted + verified): تُستخدم لأي تصدير أو إرسال تسويقي. */
export async function activeConsentFor(identity: UnsubscribeIdentity) {
  return activeConsent(await recordsFor(identity));
}

/**
 * يؤكد موافقة قناة بإضافة سجل جديد (لا تعديل لأي سجل). شروطه:
 * آخر سجل للقناة موافقة (granted) وغير مؤكَّد؛ فإن انسحب صاحبها بعد ذلك، أو أُكِّدت أصلاً، لا يُضاف شيء.
 */
export async function confirmConsent(params: {
  channel: ConsentChannelId;
  email?: string;
  phone?: string;
  source: "EMAIL_CONFIRMATION" | "ADMIN_CONFIRMATION";
  consentText: string;
  ipHash?: string | null;
  userAgent?: string | null;
}): Promise<"CONFIRMED" | "ALREADY" | "NOT_PENDING"> {
  const records = await db.consentRecord.findMany({
    where: {
      channel: params.channel,
      OR: [
        ...(params.email ? [{ email: params.email }] : []),
        ...(params.phone ? [{ phone: params.phone }] : []),
      ],
    },
    orderBy: { createdAt: "asc" },
    select: {
      channel: true,
      granted: true,
      verified: true,
      createdAt: true,
      userId: true,
      email: true,
      phone: true,
    },
  });
  const latest = records.at(-1);
  if (!latest || !latest.granted) return "NOT_PENDING";
  if (latest.verified) return "ALREADY";
  await db.consentRecord.create({
    data: {
      // نحتفظ بنفس هوية السجل المؤكَّد (بريد + هاتف + مستخدم) كي يبقى الربط بين السجلين واضحاً
      userId: latest.userId,
      email: latest.email ?? params.email ?? null,
      phone: latest.phone ?? params.phone ?? null,
      channel: params.channel,
      granted: true,
      verified: true,
      source: params.source,
      policyVersion: CONSENT_POLICY_VERSION,
      consentText: params.consentText,
      ipHash: params.ipHash ?? null,
      userAgent: params.userAgent ?? null,
    },
  });
  return "CONFIRMED";
}

export function channelsOf(identity: UnsubscribeIdentity): ConsentChannelId[] {
  return identity.channel ? [identity.channel] : ["EMAIL", "WHATSAPP", "SMS"];
}

/** حالة كل قناة لهوية (للعرض في الإدارة). */
export async function consentStatusFor(identity: UnsubscribeIdentity) {
  return consentStatus(await recordsFor(identity));
}

/**
 * هل هذا البريد هو بريد حساب المستخدم الموثَّق فعلاً؟ (Google يضمن email_verified، ورابط البريد يثبت الملكية.
 * Facebook وMicrosoft لا يُعتدّ بهما). إن كان كذلك فلا حاجة لرسالة تأكيد للموافقة.
 */
export async function isVerifiedAccountEmail(
  userId: string | null,
  email: string | null | undefined,
): Promise<boolean> {
  if (!userId || !email) return false;
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      email: true,
      emailVerified: true,
      accounts: { select: { provider: true } },
    },
  });
  if (!user?.email) return false;
  if (user.email.trim().toLowerCase() !== email.trim().toLowerCase())
    return false;
  return (
    user.emailVerified !== null ||
    user.accounts.some((a) => isVerifiedEmailProvider(a.provider))
  );
}

export type ConsentChangeResult = "GRANTED" | "REVOKED" | "UNCHANGED";

/**
 * يسجّل قرار موافقة صاحب الحساب لقناة (سجل جديد دائماً، لا تعديل لقديم).
 * لا يُضيف سجلاً إن كان القرار مطابقاً لآخر سجل. البريد يُعدّ مؤكَّداً إن كان بريد الحساب الموثَّق؛
 * واتساب وSMS يبقيان بانتظار تأكيد المدير.
 */
export async function recordAccountConsent(params: {
  userId: string;
  channel: ConsentChannelId;
  granted: boolean;
  source: "ONBOARDING" | "ACCOUNT";
  consentText: string;
  ipHash: string | null;
  userAgent: string | null;
}): Promise<{ result: ConsentChangeResult; needsEmailConfirmation: boolean }> {
  const user = await db.user.findUnique({
    where: { id: params.userId },
    select: { email: true, phone: true },
  });
  if (!user) return { result: "UNCHANGED", needsEmailConfirmation: false };
  const state = await consentStateFor({
    userId: params.userId,
    email: user.email ?? undefined,
    phone: user.phone ?? undefined,
  });
  if (state[params.channel] === params.granted)
    return { result: "UNCHANGED", needsEmailConfirmation: false };

  const emailConfirmed =
    params.granted && params.channel === "EMAIL"
      ? await isVerifiedAccountEmail(params.userId, user.email)
      : false;
  await db.consentRecord.create({
    data: {
      userId: params.userId,
      email: user.email,
      phone: user.phone,
      channel: params.channel,
      granted: params.granted,
      verified: params.granted ? emailConfirmed : false,
      source: params.source,
      policyVersion: CONSENT_POLICY_VERSION,
      consentText: params.consentText,
      ipHash: params.ipHash,
      userAgent: params.userAgent,
    },
  });
  return {
    result: params.granted ? "GRANTED" : "REVOKED",
    needsEmailConfirmation:
      params.granted && params.channel === "EMAIL" && !emailConfirmed,
  };
}

/**
 * دمج موافقات الزائر مع حسابه عند الدخول ببريد موثَّق: السجلات القديمة مرتبطة بالبريد فتظهر للحساب
 * (الاستعلام يطابق البريد). وإن كانت موافقة البريد بانتظار التأكيد فدخول صاحب البريد الموثَّق يثبت الملكية،
 * فنضيف سجلاً مؤكَّداً جديداً مرتبطاً بمعرّف المستخدم. لا نعدّل أي سجل قديم.
 */
export async function mergeVisitorConsent(
  userId: string,
  rawEmail: string,
): Promise<number> {
  const email = rawEmail.trim().toLowerCase();
  if (!email) return 0;
  const records = await db.consentRecord.findMany({
    where: { email, channel: "EMAIL" },
    orderBy: { createdAt: "asc" },
  });
  const latest = records.at(-1);
  if (!latest || !latest.granted || latest.verified) return 0;
  await db.consentRecord.create({
    data: {
      userId,
      email,
      phone: latest.phone,
      channel: "EMAIL",
      granted: true,
      verified: true,
      source: "ACCOUNT",
      policyVersion: CONSENT_POLICY_VERSION,
      consentText: "Verified by signing in with the same email",
      ipHash: null,
      userAgent: null,
    },
  });
  return 1;
}
