"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { fieldClass, FormField } from "@/components/forms/form-field";
import { updateProfile } from "@/server/actions/account";
import { profileSchema, type ProfileInput } from "@/validators/account";
import type { z } from "zod";

type Output = z.output<typeof profileSchema>;

export function ProfileForm({ defaults }: { defaults: ProfileInput }) {
  const t = useTranslations("Account.profile");
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<"idle" | "saved" | "failed">("idle");
  const form = useForm<ProfileInput, unknown, Output>({
    resolver: zodResolver(profileSchema),
    defaultValues: defaults,
  });
  const { register, handleSubmit, getValues, setError, formState } = form;
  const errors = formState.errors;

  const onSubmit = handleSubmit(() => {
    setStatus("idle");
    startTransition(async () => {
      const result = await updateProfile(getValues());
      if (result.ok) return setStatus("saved");
      if (result.error === "VALIDATION") {
        for (const [field, message] of Object.entries(result.fields))
          setError(field as keyof ProfileInput, { message });
        return;
      }
      setStatus("failed");
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <FormField label={t("name")} required error={errors.name?.message}>
        {(p) => (
          <input
            {...p}
            autoComplete="name"
            className={fieldClass}
            {...register("name")}
          />
        )}
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label={t("phone")}
          hint={t("phoneHint")}
          error={errors.phone?.message}
        >
          {(p) => (
            <input
              {...p}
              type="tel"
              dir="ltr"
              autoComplete="tel"
              className={`${fieldClass} text-start`}
              {...register("phone")}
            />
          )}
        </FormField>
        <FormField label={t("company")} error={errors.company?.message}>
          {(p) => (
            <input
              {...p}
              autoComplete="organization"
              className={fieldClass}
              {...register("company")}
            />
          )}
        </FormField>
      </div>
      <FormField label={t("locale")}>
        {(p) => (
          <select {...p} className={fieldClass} {...register("locale")}>
            <option value="ar">العربية</option>
            <option value="en">English</option>
          </select>
        )}
      </FormField>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? t("saving") : t("save")}
        </Button>
        {status === "saved" && (
          <p
            role="status"
            className="text-sm text-green-700"
            data-testid="profile-saved"
          >
            {t("saved")}
          </p>
        )}
        {status === "failed" && (
          <p role="alert" className="text-sm text-red-700">
            {t("failed")}
          </p>
        )}
      </div>
    </form>
  );
}
