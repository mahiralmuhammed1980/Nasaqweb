"use client";

import { useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { fieldClass, FormField } from "@/components/forms/form-field";
import { track } from "@/lib/analytics/track";
import { useRouter } from "@/i18n/navigation";
import { completeOnboarding, skipOnboarding } from "@/server/actions/account";

type Props = { defaults: { name: string; phone: string; hasEmail: boolean } };

/** شاشة الترحيب بعد أول دخول: خانات الموافقة اختيارية وغير محددة مسبقاً ومستقلة عن الكوكيز. */
export function WelcomeForm({ defaults }: Props) {
  const t = useTranslations("Welcome");
  const tc = useTranslations("Consent");
  const ts = useTranslations("Site");
  const locale = useLocale() as "ar" | "en";
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState(defaults.name);
  const [phone, setPhone] = useState(defaults.phone);
  const [email, setEmail] = useState(false);
  const [whatsapp, setWhatsapp] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    startTransition(async () => {
      const r = await completeOnboarding({
        name,
        phone,
        email,
        whatsapp,
        locale,
      });
      if (!r.ok) {
        if (r.error === "VALIDATION") return setErrors(r.fields);
        return setErrors({ form: "generic" });
      }
      if (email)
        track("marketing_consent_changed", {
          channel: "EMAIL",
          granted: true,
          source: "ONBOARDING",
        });
      if (whatsapp)
        track("marketing_consent_changed", {
          channel: "WHATSAPP",
          granted: true,
          source: "ONBOARDING",
        });
      router.replace("/account");
    });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <FormField label={t("name")} required error={errors.name}>
        {(p) => (
          <input
            {...p}
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            className={fieldClass}
          />
        )}
      </FormField>
      <FormField label={t("phone")} hint={t("phoneHint")} error={errors.phone}>
        {(p) => (
          <input
            {...p}
            type="tel"
            dir="ltr"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            autoComplete="tel"
            className={`${fieldClass} text-start`}
          />
        )}
      </FormField>
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">{t("consentTitle")}</legend>
        <p className="text-muted-foreground text-xs">{t("consentNote")}</p>
        {defaults.hasEmail && (
          <label className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              className="mt-1 size-4"
              checked={email}
              onChange={(e) => setEmail(e.target.checked)}
            />
            <span>
              {tc("account", {
                siteName: ts("name"),
                channel: tc("channels.EMAIL"),
              })}
            </span>
          </label>
        )}
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            className="mt-1 size-4"
            checked={whatsapp}
            onChange={(e) => setWhatsapp(e.target.checked)}
          />
          <span>
            {tc("account", {
              siteName: ts("name"),
              channel: tc("channels.WHATSAPP"),
            })}
          </span>
        </label>
      </fieldset>
      {errors.form && (
        <p role="alert" className="text-sm text-red-700">
          {t("failed")}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? t("saving") : t("continue")}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              await skipOnboarding();
              router.replace("/account");
            })
          }
        >
          {t("skip")}
        </Button>
      </div>
    </form>
  );
}
