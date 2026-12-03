import type { PostHog } from "posthog-js";
import { readAnalyticsConsent } from "@/lib/consent-cookie";

/**
 * طبقة التتبع الوحيدة (SPEC §9). لا استدعاء مباشر لـ posthog.capture في المكوّنات.
 * الخصائص معرّفات وقيم تقنية فقط: ممنوع البريد والهاتف والاسم (قاعدة 4)،
 * والنوع يمنع إضافة خصائص غير معرّفة هنا.
 */
export type AnalyticsEvents = {
  product_viewed: {
    product_id: string;
    product_type: "EXE" | "SAAS" | "APK";
    has_offer: boolean;
  };
  product_preview_opened: {
    product_id: string;
    mode: "iframe" | "new_tab";
    device: "desktop" | "tablet" | "mobile";
  };
  product_video_played: { product_id: string };
  screenshot_opened: { product_id: string; index: number };
  trial_download_clicked: { product_id: string };
  order_cta_clicked: {
    product_id?: string;
    hardware_id?: string;
    location: "hero" | "sticky" | "plan" | "offer" | "article" | "hardware";
    plan_id?: string;
  };
  order_request_submitted: {
    product_id?: string;
    hardware_id?: string;
    plan_id?: string;
    has_offer: boolean;
    preferred_channel: "WHATSAPP" | "PHONE" | "EMAIL";
    marketing_opt_in: boolean;
  };
  whatsapp_clicked: { location: string; product_id?: string };
  offer_viewed: { offer_id: string };
  hardware_viewed: { hardware_id: string; category?: string };
  tutorial_played: { tutorial_id: string; product_id?: string };
  article_read: { article_id: string; product_id?: string };
  search_performed: { query: string; results_count: number };
  filter_applied: { filter: string; value: string };
  signup_completed: { provider: string };
  login_completed: { provider: string };
  marketing_consent_changed: {
    channel: "EMAIL" | "WHATSAPP" | "SMS";
    granted: boolean;
    source: string;
  };
};

export type AnalyticsEventName = keyof AnalyticsEvents;

/** مفاتيح تُرفض دائماً حتى لو مرّت من النوع (دفاع إضافي) */
const FORBIDDEN_KEYS = new Set([
  "email",
  "phone",
  "name",
  "first_name",
  "last_name",
  "full_name",
  "username",
  "password",
]);

const MAX_QUERY_LENGTH = 80;

/** يزيل المفاتيح الممنوعة ويقصّ نص البحث. يُستخدم قبل الإرسال ويُختبر منفصلاً. */
export function sanitizeProps(
  props: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(props)) {
    if (FORBIDDEN_KEYS.has(key.toLowerCase())) continue;
    if (value === undefined) continue;
    out[key] =
      key === "query" && typeof value === "string"
        ? value.slice(0, MAX_QUERY_LENGTH)
        : value;
  }
  return out;
}

let client: PostHog | null = null;
// أحداث وقعت بعد الموافقة وقبل اكتمال تحميل PostHog (تحميل كسول): تُرسل عند الربط.
const MAX_QUEUE = 50;
let queue: { event: string; props: Record<string, unknown> }[] = [];

/** يربط العميل بعد تحميل PostHog (بعد الموافقة فقط) أو يفصله عند السحب. */
export function setAnalyticsClient(next: PostHog | null) {
  client = next;
  const pending = queue;
  queue = [];
  if (next) for (const item of pending) next.capture(item.event, item.props);
}

export function track<E extends AnalyticsEventName>(
  event: E,
  props: AnalyticsEvents[E],
) {
  const clean = sanitizeProps(props);
  if (client) return void client.capture(event, clean);
  // بلا عميل: لا يُحفظ شيء إلا إذا كانت الموافقة موجودة فعلاً (لا تتبّع لما قبل القبول)
  if (typeof document === "undefined") return;
  if (!readAnalyticsConsent(document.cookie)) return;
  queue.push({ event, props: clean });
  if (queue.length > MAX_QUEUE) queue.shift();
}

/** للاختبارات */
export function clearAnalyticsQueue() {
  queue = [];
}
