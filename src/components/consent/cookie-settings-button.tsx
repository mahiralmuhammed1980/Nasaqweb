"use client";

import { useTranslations } from "next-intl";
import { OPEN_COOKIE_SETTINGS_EVENT } from "@/lib/consent-events";

/** رابط التذييل «إعدادات الكوكيز»: يعيد فتح الشريط لتغيير الاختيار في أي وقت. */
export function CookieSettingsButton({ className }: { className?: string }) {
  const t = useTranslations("Cookies");
  return (
    <button
      type="button"
      className={className}
      onClick={() =>
        window.dispatchEvent(new CustomEvent(OPEN_COOKIE_SETTINGS_EVENT))
      }
    >
      {t("settings")}
    </button>
  );
}
