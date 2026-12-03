"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import {
  readConsentChoice,
  serializeConsentCookie,
  type CookieChoice,
} from "@/lib/consent-cookie";
import {
  CONSENT_CHANGED_EVENT,
  OPEN_COOKIE_SETTINGS_EVENT,
} from "@/lib/consent-events";

function subscribeToConsent(onChange: () => void) {
  window.addEventListener(CONSENT_CHANGED_EVENT, onChange);
  return () => window.removeEventListener(CONSENT_CHANGED_EVENT, onChange);
}

/**
 * شريط موافقة الكوكيز (SPEC §8.1): قبول الكل / رفض / تخصيص.
 * يظهر عند أول زيارة، ويُعاد فتحه من «إعدادات الكوكيز» في التذييل.
 * الرفض والقبول بنفس الظهور والوزن حتى لا يُدفع الزائر نحو القبول.
 */
export function CookieConsent() {
  const t = useTranslations("Cookies");
  // لا قرار محفوظ ← يظهر الشريط. الخادم لا يعرف الكوكي فلا يُعرض عند التصيير الأولي (لا hydration mismatch).
  const needsChoice = useSyncExternalStore(
    subscribeToConsent,
    () => readConsentChoice(document.cookie) === null,
    () => false,
  );
  const [reopened, setReopened] = useState(false);
  const [customizing, setCustomizing] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const regionRef = useRef<HTMLDivElement>(null);
  const open = needsChoice || reopened;

  useEffect(() => {
    const reopen = () => {
      const current = readConsentChoice(document.cookie);
      setAnalytics(current?.analytics ?? false);
      setCustomizing(true);
      setReopened(true);
    };
    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, reopen);
    return () => window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, reopen);
  }, []);

  useEffect(() => {
    if (open && customizing) regionRef.current?.focus();
  }, [open, customizing]);

  function decide(choice: CookieChoice) {
    document.cookie = serializeConsentCookie(choice);
    window.dispatchEvent(
      new CustomEvent(CONSENT_CHANGED_EVENT, { detail: choice }),
    );
    setReopened(false);
    setCustomizing(false);
  }

  if (!open) return null;

  return (
    <div
      ref={regionRef}
      tabIndex={-1}
      role="region"
      aria-label={t("title")}
      data-testid="cookie-banner"
      className="border-border bg-background fixed inset-x-0 bottom-0 z-50 border-t p-4 shadow-lg"
    >
      <div className="mx-auto flex max-w-5xl flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="space-y-2 text-sm">
          <p className="font-semibold">{t("title")}</p>
          <p className="text-muted-foreground">
            {t("description")}{" "}
            <Link href="/privacy" className="text-primary underline">
              {t("learnMore")}
            </Link>
          </p>
          {customizing && (
            <fieldset className="space-y-2 pt-1">
              <legend className="sr-only">{t("categories")}</legend>
              <label className="flex items-start gap-2">
                <input type="checkbox" checked disabled className="mt-1" />
                <span>
                  <span className="font-medium">{t("necessary")}</span>
                  <span className="text-muted-foreground block">
                    {t("necessaryHint")}
                  </span>
                </span>
              </label>
              <label className="flex items-start gap-2">
                <input
                  type="checkbox"
                  checked={analytics}
                  onChange={(e) => setAnalytics(e.target.checked)}
                  className="mt-1"
                />
                <span>
                  <span className="font-medium">{t("analytics")}</span>
                  <span className="text-muted-foreground block">
                    {t("analyticsHint")}
                  </span>
                </span>
              </label>
            </fieldset>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {customizing ? (
            <Button onClick={() => decide({ analytics })}>{t("save")}</Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => setCustomizing(true)}>
                {t("customize")}
              </Button>
              <Button
                variant="outline"
                onClick={() => decide({ analytics: false })}
              >
                {t("reject")}
              </Button>
              <Button onClick={() => decide({ analytics: true })}>
                {t("acceptAll")}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
