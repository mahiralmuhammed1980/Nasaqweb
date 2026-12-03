"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Controller, useForm, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";
import { saveArticle } from "@/server/actions/admin/tutorials";
import {
  articleSchema,
  type ArticleFormValues,
  type ArticleInput,
} from "@/validators/learn";
import { Field, inputClass, textareaClass } from "./field";
import { ImageField } from "./image-field";
import { MarkdownEditor } from "./markdown-editor";

type Props = {
  initial: ArticleFormValues;
  products: { id: string; name: string }[];
};

const msg = (error: { message?: string } | undefined) => error?.message;

export function ArticleForm({ initial, products }: Props) {
  const t = useTranslations("AdminLearn");
  const tp = useTranslations("AdminProducts");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [tab, setTab] = useState<"ar" | "en">("ar");
  const isEdit = Boolean(initial.id);

  const form = useForm<ArticleFormValues, unknown, ArticleInput>({
    resolver: zodResolver(articleSchema),
    defaultValues: initial,
  });
  const { register, control, handleSubmit, setError, formState } = form;
  const errors = formState.errors as FieldErrors<ArticleFormValues>;

  const onSubmit = handleSubmit((values) => {
    setFormError(null);
    setSaved(false);
    startTransition(async () => {
      const result = await saveArticle({ ...values, id: initial.id });
      if (result.ok) {
        setSaved(true);
        if (!isEdit) router.replace(`/admin/articles/${result.data.id}`);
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

      <Controller
        control={control}
        name="coverImage"
        render={({ field }) => (
          <ImageField
            label={t("fields.cover")}
            value={field.value}
            onChange={field.onChange}
            invalid={!!errors.coverImage}
          />
        )}
      />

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
              label={t("fields.excerpt")}
              error={msg(errors[l.key]?.excerpt)}
            >
              {(p) => (
                <textarea
                  {...p}
                  rows={3}
                  dir={l.key === "ar" ? "rtl" : "ltr"}
                  className={textareaClass}
                  {...register(`${l.key}.excerpt`)}
                />
              )}
            </Field>
            <Field
              label={t("fields.body")}
              error={msg(errors[l.key]?.body)}
              hint={t("hints.markdown")}
            >
              {(p) => (
                <Controller
                  control={control}
                  name={`${l.key}.body`}
                  render={({ field }) => (
                    <MarkdownEditor
                      id={p.id}
                      value={field.value}
                      onChange={field.onChange}
                      invalid={p["aria-invalid"]}
                      describedBy={p["aria-describedby"]}
                    />
                  )}
                />
              )}
            </Field>
            <Field
              label={t("fields.seoTitle")}
              error={msg(errors[l.key]?.seoTitle)}
            >
              {(p) => (
                <input
                  {...p}
                  className={inputClass}
                  {...register(`${l.key}.seoTitle`)}
                />
              )}
            </Field>
            <Field
              label={t("fields.seoDescription")}
              error={msg(errors[l.key]?.seoDescription)}
            >
              {(p) => (
                <textarea
                  {...p}
                  rows={2}
                  className={textareaClass}
                  {...register(`${l.key}.seoDescription`)}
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
          <Link href="/admin/articles">{tp("backToList")}</Link>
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
