import type { Locale } from "@/i18n/routing";

/**
 * تنسيق تاريخ ووقت للإدارة بأرقام لاتينية ونظام 24 ساعة وتوقيت UTC.
 * الأرقام اللاتينية وغياب «ص/م» يمنعان تداخل الاتجاهين (RTL/LTR) داخل جداول الإدارة.
 */
export function adminDateFormatter(locale: Locale) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
    hourCycle: "h23",
    numberingSystem: "latn",
  });
}
