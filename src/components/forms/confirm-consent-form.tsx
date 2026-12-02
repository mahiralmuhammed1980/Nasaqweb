"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { confirmMarketingConsent } from "@/server/actions/consent";

/** تأكيد صريح بنقرة: ماسحات الأمان قد تفتح روابط البريد آلياً فلا نؤكد بمجرد فتح الصفحة. */
export function ConfirmConsentForm({ token }: { token: string }) {
  const t = useTranslations("ConfirmConsent");
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<
    "idle" | "done" | "already" | "notPending" | "failed"
  >("idle");

  if (result === "done" || result === "already") {
    return (
      <p
        role="status"
        className="text-lg font-medium"
        data-testid="confirm-consent-result"
      >
        {t(result)}
      </p>
    );
  }
  return (
    <div className="space-y-3">
      <Button
        type="button"
        size="lg"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const r = await confirmMarketingConsent(token);
            setResult(
              r.ok
                ? r.already
                  ? "already"
                  : "done"
                : r.error === "NOT_PENDING"
                  ? "notPending"
                  : "failed",
            );
          })
        }
      >
        {pending ? t("working") : t("confirm")}
      </Button>
      {(result === "failed" || result === "notPending") && (
        <p role="alert" className="text-sm text-red-700">
          {t(result)}
        </p>
      )}
    </div>
  );
}
