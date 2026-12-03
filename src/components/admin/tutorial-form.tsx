"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useForm, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";
import { saveTutorial } from "@/server/actions/admin/tutorials";
import {
  tutorialSchema,
  type TutorialFormValues,
  type TutorialInput,
} from "@/validators/learn";
import { Field, inputClass, textareaClass } from "./field";

type Props = {
  initial: TutorialFormValues;
  products: { id: string; name: string }[];
};

const msg = (error: { message?: string } | undefined) => error?.message;

export function TutorialForm({ initial, products }: Props) {
  const t = useTranslations("AdminLearn");
  const tp = useTranslations("AdminProducts");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [tab, setTab] = useState<"ar" | "en">("ar");
  const isEdit = Boolean(initial.id);

  const form = useForm<TutorialFormValues, unknown, TutorialInput>({
    resolver: zodResolver(tutorialSchema),
    defaultValues: initial,
  });
  const { register, handleSubmit, setError, formState } = form;
  const errors = formState.errors as FieldErrors<TutorialFormValues>;

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    setSaved(false);
    startTransition(async () => {
      const result = await saveTutorial({ ...values, id: initial.id });
      if (result.ok) {
        setSaved(true);
        if (!isEdit) router.replace(`/admin/tutorials/${result.data.id}`);
        else router.refresh();
        return;
      }
      if (result.error === "SLUG_TAKEN")
        setError("slug", { message: "slugTaken" });
      else
        setFormError(
          tp.has(`errors.${result.error}`)
            ? tp(`errors.${result.error}`)
            : tp("errors.generic"),
        );
    });
  });

  const locales = [
    { key: "ar" as const, label: tp("tabs.ar") },
    { key: "en" as const, label: tp("tabs.en") },
  ];

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label={tp("fields.slug")}
          error={msg(errors.slug)}
          hint={tp("hints.slug")}
        >
          {(p) => (
            <input
              {...p}
              dir="ltr"
              className={inputClass}
              {...register("slug")}
            />
          )}
        </Field>
        <Field label={t("fields.product")} error={msg(errors.productId)}>
          {(p) => (
            <select
              {...p}
              className={inputClass}
              {...register("productId", {
                setValueAs: (v: string) => (v ? v : null),
              })}
            >
              <option value="">{t("fields.noProduct")}</option>
              {products.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t("fields.provider")} error={msg(errors.videoProvider)}>
          {(p) => (
            <select
              {...p}
              className={inputClass}
              {...register("videoProvider")}
            >
              <option value="YOUTUBE">YouTube</option>
              <option value="BUNNY">Bunny</option>
            </select>
          )}
        </Field>
        <Field
          label={t("fields.videoId")}
          error={msg(errors.videoId)}
          hint={t("hints.videoId")}
        >
          {(p) => (
            <input
              {...p}
              dir="ltr"
              className={inputClass}
              {...register("videoId")}
            />
          )}
        </Field>
        <Field label={t("fields.duration")} error={msg(errors.durationSec)}>
          {(p) => (
            <input
              {...p}
              type="number"
              min={1}
              dir="ltr"
              className={inputClass}
              {...register("durationSec", {
                setValueAs: (v: string) =>
                  v === "" || v == null ? null : Number(v),
              })}
            />
          )}
        </Field>
        <Field label={t("fields.visibility")} error={msg(errors.visibility)}>
          {(p) => (
            <select {...p} className={inputClass} {...register("visibility")}>
              <option value="PUBLIC">{t("visibility.PUBLIC")}</option>
              <option value="LOGGED_IN">{t("visibility.LOGGED_IN")}</option>
            </select>
          )}
        </Field>
        <Field label={tp("fields.status")} error={msg(errors.status)}>
          {(p) => (
            <select {...p} className={inputClass} {...register("status")}>
              <option value="DRAFT">{tp("status.DRAFT")}</option>
              <option value="PUBLISHED">{tp("status.PUBLISHED")}</option>
              <option value="ARCHIVED">{tp("status.ARCHIVED")}</option>
            </select>
          )}
        </Field>
      </div>

      <section className="space-y-4">
        <div role="tablist" className="flex gap-1">
          {locales.map((l) => (
            <button
              key={l.key}
              type="button"
              role="tab"
              aria-selected={tab === l.key}
              onClick={() => setTab(l.key)}
              className={`rounded px-3 py-1 text-sm ${tab === l.key ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`}
            >
              {l.label}
            </button>
          ))}
        </div>
        {locales.map((l) => (
          <div
            key={l.key}
            id={`panel-${l.key}`}
            hidden={tab !== l.key}
            className="space-y-4"
          >
            <Field label={t("fields.title")} error={msg(errors[l.key]?.title)}>
              {(p) => (
                <input
                  {...p}
                  dir={l.key === "ar" ? "rtl" : "ltr"}
                  className={inputClass}
                  {...register(`${l.key}.title`)}
                />
              )}
            </Field>
            <Field
              label={t("fields.description")}
              error={msg(errors[l.key]?.description)}
            >
              {(p) => (
                <textarea
                  {...p}
                  rows={5}
                  dir={l.key === "ar" ? "rtl" : "ltr"}
                  className={textareaClass}
                  {...register(`${l.key}.description`)}
                />
              )}
            </Field>
          </div>
        ))}
        <p className="text-muted-foreground text-xs">
          {tp("hints.englishOptional")}
        </p>
      </section>

      <div className="border-border bg-background sticky bottom-0 -mx-4 flex flex-wrap items-center gap-3 border-t px-4 py-3">
        <Button type="submit" disabled={pending}>
          {pending ? tp("saving") : tp("save")}
        </Button>
        <Button asChild variant="ghost">
          <Link href="/admin/tutorials">{tp("backToList")}</Link>
        </Button>
        {saved && (
          <p role="status" className="text-sm text-green-700">
            {tp("saved")}
          </p>
        )}
        {formError && (
          <p role="alert" className="text-sm text-red-700">
            {formError}
          </p>
        )}
        {Object.keys(errors).length > 0 && (
          <p role="alert" className="text-sm text-red-700">
            {tp("errors.fixFields")}
          </p>
        )}
      </div>
    </form>
  );
}
