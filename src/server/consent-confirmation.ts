import { emailTranslator } from "@/lib/email/i18n";
import { sendEmail, type SendResult } from "@/lib/email/send";
import { NotificationEmail } from "@/lib/email/templates/notification";
import { absoluteUrl } from "@/lib/seo";
import { createConfirmToken } from "@/lib/unsubscribe-token";

/**
 * بريد تأكيد الموافقة التسويقية (double opt-in): رابط موقّع ينتهي بعد 30 يوماً.
 * لا يرمي أبداً (الطلب محفوظ قبل استدعائه)، ولا يُسجَّل البريد في السجلات.
 */
export async function sendConsentConfirmationEmail(params: {
  email: string;
  locale: "ar" | "en";
}): Promise<SendResult> {
  try {
    const { email, locale } = params;
    const t = await emailTranslator(locale, "Emails.ConsentConfirm");
    const siteName = (await emailTranslator(locale, "Site"))("name");
    const url = absoluteUrl(
      locale,
      `/confirm-consent/${createConfirmToken(email)}`,
    );
    const subject = t("subject", { siteName });
    return await sendEmail({
      to: email,
      subject,
      kind: "CONSENT_CONFIRMATION",
      react: NotificationEmail({
        locale,
        siteName,
        preview: t("preview"),
        heading: t("heading"),
        intro: t("intro", { siteName }),
        cta: { label: t("button"), url },
        footer: t("footer"),
      }),
    });
  } catch (error) {
    console.error(
      "[consent] confirmation email failed",
      error instanceof Error ? error.name : "unknown",
    );
    return { ok: false, reason: "EXCEPTION" };
  }
}
