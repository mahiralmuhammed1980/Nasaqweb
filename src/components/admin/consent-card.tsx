"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { confirmWhatsappConsentAction } from "@/server/actions/admin/orders";

type Status = "NONE" | "PENDING" | "ACTIVE" | "REVOKED";

/** حالة الموافقة التسويقية لكل قناة، وزر التأكيد اليدوي لواتساب (بعد ردّ الزبون «نعم»). */
export function ConsentCard({
  orderId,
  email,
  whatsapp,
}: {
  orderId: string;
  email: Status;
  whatsapp: Status;
}) {
  const t = useTranslations("AdminOrders.consent");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<"idle" | "confirmed" | "failed">(
    "idle",
  );
  return (
    <section
      aria-labelledby="consent-title"
      className="border-border space-y-3 rounded-xl border p-4"
    >
      <h2 id="consent-title" className="text-lg font-semibold">
        {t("title")}
      </h2>
      <ul className="space-y-1 text-sm">
        <li className="flex gap-3">
          <span className="text-muted-foreground w-44">{t("email")}</span>
          <span data-testid="consent-email">{t(`statuses.${email}`)}</span>
        </li>
        <li className="flex gap-3">
          <span className="text-muted-foreground w-44">{t("whatsapp")}</span>
          <span data-testid="consent-whatsapp">
            {t(`statuses.${whatsapp}`)}
          </span>
        </li>
      </ul>
      {whatsapp === "PENDING" && (
        <div className="space-y-2">
          <p className="text-muted-foreground text-sm">{t("confirmHint")}</p>
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const r = await confirmWhatsappConsentAction({ id: orderId });
                if (r.ok) {
                  setMessage("confirmed");
                  router.refresh();
                } else setMessage("failed");
              })
            }
          >
            {pending ? t("confirming") : t("confirmWhatsapp")}
          </Button>
          {message === "failed" && (
            <p role="alert" className="text-sm text-red-700">
              {t("failed")}
            </p>
          )}
        </div>
      )}
      {message === "confirmed" && (
        <p role="status" className="text-sm text-green-700">
          {t("confirmed")}
        </p>
      )}
    </section>
  );
}
