"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import {
  CONSENT_CHANNELS,
  type ConsentChannelId,
  type ConsentStatus,
} from "@/lib/consent";
import { track } from "@/lib/analytics/track";
import { setMarketingConsent } from "@/server/actions/account";

type Props = { initial: Record<ConsentChannelId, ConsentStatus> };

/** مفتاح لكل قناة: التشغيل = يوجد طلب موافقة سارٍ أو بانتظار التأكيد. كل تبديل يضيف سجلاً جديداً في الخادم. */
export function ConsentToggles({ initial }: Props) {
  const t = useTranslations("Account.consent");
  const tc = useTranslations("Consent.channels");
  const [state, setState] = useState(initial);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  function toggle(channel: ConsentChannelId, granted: boolean) {
    setMessage(null);
    startTransition(async () => {
      const r = await setMarketingConsent({ channel, granted });
      if (!r.ok) {
        return setMessage(
          t.has(`errors.${r.error}`)
            ? t(`errors.${r.error}`)
            : t("errors.FAILED"),
        );
      }
      setState((s) => ({
        ...s,
        [channel]: !granted
          ? "REVOKED"
          : channel === "EMAIL" && !r.pendingEmail
            ? "ACTIVE"
            : "PENDING",
      }));
      if (r.result !== "UNCHANGED")
        track("marketing_consent_changed", {
          channel,
          granted,
          source: "ACCOUNT",
        });
      if (granted && r.pendingEmail) setMessage(t("pendingEmail"));
    });
  }

  return (
    <div className="space-y-3">
      <ul className="divide-border border-border divide-y rounded-xl border">
        {CONSENT_CHANNELS.map((channel) => {
          const status = state[channel];
          const on = status === "ACTIVE" || status === "PENDING";
          return (
            <li
              key={channel}
              className="flex items-center justify-between gap-4 p-4"
            >
              <div>
                <p className="font-medium">{tc(channel)}</p>
                <p
                  className="text-muted-foreground text-sm"
                  data-testid={`consent-status-${channel}`}
                >
                  {t(`status.${status}`)}
                </p>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  role="switch"
                  className="size-5"
                  checked={on}
                  disabled={pending}
                  aria-label={tc(channel)}
                  onChange={(e) => toggle(channel, e.target.checked)}
                />
              </label>
            </li>
          );
        })}
      </ul>
      {message && (
        <p role="status" className="text-muted-foreground text-sm">
          {message}
        </p>
      )}
    </div>
  );
}
