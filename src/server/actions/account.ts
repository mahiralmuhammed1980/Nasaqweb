"use server";

import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getTranslations } from "next-intl/server";
import { CONSENT_CHANNELS, CONSENT_POLICY_VERSION } from "@/lib/consent";
import { withdrawalIdentities, type ConsentChannelId } from "@/lib/consent";
import { requireUser } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { getClientIp, hashIp } from "@/lib/request-meta";
import { sendConsentConfirmationEmail } from "@/server/consent-confirmation";
import {
  recordAccountConsent,
  type ConsentChangeResult,
} from "@/server/consent";
import {
  consentChoiceSchema,
  deleteAccountSchema,
  onboardingSchema,
  profileSchema,
} from "@/validators/account";

type FieldErrors = Record<string, string>;
export type AccountResult =
  | { ok: true }
  | { ok: false; error: "VALIDATION"; fields: FieldErrors }
  | { ok: false; error: "UNAUTHORIZED" | "FAILED" };

function fieldErrors(error: {
  issues: { path: PropertyKey[]; message: string }[];
}): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}

async function requestMeta() {
  const h = await headers();
  return {
    ipHash: hashIp(getClientIp(h)),
    userAgent: h.get("user-agent")?.slice(0, 300) ?? null,
  };
}

async function consentText(
  locale: "ar" | "en",
  channel: ConsentChannelId,
): Promise<string> {
  const t = await getTranslations({ locale, namespace: "Consent" });
  const site = await getTranslations({ locale, namespace: "Site" });
  return t("account", {
    siteName: site("name"),
    channel: t(`channels.${channel}`),
  });
}

async function currentUserOrNull() {
  try {
    return await requireUser();
  } catch {
    return null;
  }
}

/** تحديث الملف الشخصي. المستخدم يعدّل حسابه فقط (المعرّف من الجلسة، لا من المدخلات). */
export async function updateProfile(raw: unknown): Promise<AccountResult> {
  const user = await currentUserOrNull();
  if (!user) return { ok: false, error: "UNAUTHORIZED" };
  const parsed = profileSchema.safeParse(raw);
  if (!parsed.success)
    return {
      ok: false,
      error: "VALIDATION",
      fields: fieldErrors(parsed.error),
    };
  try {
    await db.user.update({ where: { id: user.id }, data: parsed.data });
    revalidatePath("/[locale]/account", "page");
    return { ok: true };
  } catch (error) {
    console.error(
      "[account] profile update failed",
      error instanceof Error ? error.name : "unknown",
    );
    return { ok: false, error: "FAILED" };
  }
}

export type ConsentActionResult =
  | { ok: true; result: ConsentChangeResult; pendingEmail: boolean }
  | {
      ok: false;
      error:
        | "VALIDATION"
        | "UNAUTHORIZED"
        | "NEEDS_PHONE"
        | "NEEDS_EMAIL"
        | "FAILED";
    };

/** مفتاح تشغيل/إيقاف قناة في صفحة الحساب: كل تغيير = سجل جديد. */
export async function setMarketingConsent(
  raw: unknown,
): Promise<ConsentActionResult> {
  const user = await currentUserOrNull();
  if (!user) return { ok: false, error: "UNAUTHORIZED" };
  const parsed = consentChoiceSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "VALIDATION" };
  const { channel, granted } = parsed.data;
  try {
    const row = await db.user.findUnique({
      where: { id: user.id },
      select: { email: true, phone: true, locale: true },
    });
    if (!row) return { ok: false, error: "UNAUTHORIZED" };
    if (granted && channel === "EMAIL" && !row.email)
      return { ok: false, error: "NEEDS_EMAIL" };
    if (granted && channel !== "EMAIL" && !row.phone)
      return { ok: false, error: "NEEDS_PHONE" };
    const locale = row.locale === "en" ? "en" : "ar";
    const meta = await requestMeta();
    const { result, needsEmailConfirmation } = await recordAccountConsent({
      userId: user.id,
      channel,
      granted,
      source: "ACCOUNT",
      consentText: await consentText(locale, channel),
      ...meta,
    });
    if (needsEmailConfirmation && row.email)
      await sendConsentConfirmationEmail({ email: row.email, locale });
    revalidatePath("/[locale]/account", "page");
    return { ok: true, result, pendingEmail: needsEmailConfirmation };
  } catch (error) {
    console.error(
      "[account] consent change failed",
      error instanceof Error ? error.name : "unknown",
    );
    return { ok: false, error: "FAILED" };
  }
}

/** شاشة الترحيب: تحفظ الاسم/الهاتف والموافقات المختارة، وتُعلّم المستخدم بأنه أكملها. */
export async function completeOnboarding(raw: unknown): Promise<AccountResult> {
  const user = await currentUserOrNull();
  if (!user) return { ok: false, error: "UNAUTHORIZED" };
  const parsed = onboardingSchema.safeParse(raw);
  if (!parsed.success)
    return {
      ok: false,
      error: "VALIDATION",
      fields: fieldErrors(parsed.error),
    };
  const { name, phone, email, whatsapp, locale } = parsed.data;
  if (whatsapp && !phone)
    return {
      ok: false,
      error: "VALIDATION",
      fields: { phone: "consentNeedsPhone" },
    };
  try {
    const row = await db.user.update({
      where: { id: user.id },
      data: { name, phone, locale, onboardedAt: new Date() },
      select: { email: true },
    });
    const meta = await requestMeta();
    let pendingEmail = false;
    const wanted: ConsentChannelId[] = [
      ...(email && row.email ? (["EMAIL"] as const) : []),
      ...(whatsapp ? (["WHATSAPP"] as const) : []),
    ];
    for (const channel of wanted) {
      const r = await recordAccountConsent({
        userId: user.id,
        channel,
        granted: true,
        source: "ONBOARDING",
        consentText: await consentText(locale, channel),
        ...meta,
      });
      if (r.needsEmailConfirmation) pendingEmail = true;
    }
    if (pendingEmail && row.email)
      await sendConsentConfirmationEmail({ email: row.email, locale });
    revalidatePath("/[locale]/account", "page");
    return { ok: true };
  } catch (error) {
    console.error(
      "[account] onboarding failed",
      error instanceof Error ? error.name : "unknown",
    );
    return { ok: false, error: "FAILED" };
  }
}

/** تخطّي الترحيب بلا أي موافقة. */
export async function skipOnboarding(): Promise<AccountResult> {
  const user = await currentUserOrNull();
  if (!user) return { ok: false, error: "UNAUTHORIZED" };
  await db.user.update({
    where: { id: user.id },
    data: { onboardedAt: new Date() },
  });
  return { ok: true };
}

/**
 * حذف الحساب (SPEC §4): يحذف المستخدم وجلساته وحساباته المرتبطة، ويُبقي الطلبات مجهولة الهوية،
 * ويضيف سجل سحب لكل قناة. المدير لا يحذف حسابه من هنا (يحمي مقالاته وصلاحياته).
 */
export async function deleteAccount(raw: unknown): Promise<AccountResult> {
  const user = await currentUserOrNull();
  if (!user) return { ok: false, error: "UNAUTHORIZED" };
  if (user.role === "ADMIN") return { ok: false, error: "FAILED" };
  if (!deleteAccountSchema.safeParse(raw).success)
    return { ok: false, error: "VALIDATION", fields: {} };
  try {
    const meta = await requestMeta();
    await db.$transaction(async (tx) => {
      const row = await tx.user.findUnique({
        where: { id: user.id },
        select: { email: true, phone: true },
      });
      if (!row) return;
      const orders = await tx.orderRequest.findMany({
        where: { userId: user.id },
        select: { email: true, phone: true },
      });
      const identities = withdrawalIdentities(row, orders);
      await tx.consentRecord.createMany({
        data: identities.flatMap((identity, index) =>
          CONSENT_CHANNELS.map((channel) => ({
            // معرّف المستخدم على أول هوية فقط (هوية الحساب)
            userId: index === 0 ? user.id : null,
            email: identity.email,
            phone: identity.phone,
            channel,
            granted: false,
            verified: false,
            source: "ACCOUNT_DELETION" as const,
            policyVersion: CONSENT_POLICY_VERSION,
            consentText: "Account deleted",
            ipHash: meta.ipHash,
            userAgent: meta.userAgent,
          })),
        ),
      });
      // الطلبات تبقى للإحصاءات لكن بلا أي بيانات تعريف
      await tx.orderRequest.updateMany({
        where: { userId: user.id },
        data: {
          userId: null,
          name: "—",
          phone: "",
          phoneHasWhatsapp: false,
          email: null,
          company: null,
          city: null,
          country: null,
          message: null,
          ipHash: "deleted",
        },
      });
      await tx.contactMessage.deleteMany({ where: { userId: user.id } });
      await tx.user.delete({ where: { id: user.id } });
    });
  } catch (error) {
    console.error(
      "[account] delete failed",
      error instanceof Error ? error.name : "unknown",
    );
    return { ok: false, error: "FAILED" };
  }
  // الجلسة حُذفت مع المستخدم؛ نمسح كوكي الجلسة من المتصفح (signOut كان سيحاول حذف جلسة محذوفة)
  const jar = await cookies();
  for (const name of ["authjs.session-token", "__Secure-authjs.session-token"])
    jar.delete(name);
  return { ok: true };
}
