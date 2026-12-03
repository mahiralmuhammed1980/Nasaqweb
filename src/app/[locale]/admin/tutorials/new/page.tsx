import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { TutorialForm } from "@/components/admin/tutorial-form";
import { isLocale } from "@/i18n/routing";
import { emptyTutorialForm } from "@/lib/admin/learn-form-values";
import { requireAdminPage } from "@/lib/auth/page-guards";
import { pickTranslation } from "@/lib/localized";
import { listProductOptions } from "@/server/queries/admin-offers-hardware";

export default async function NewTutorialPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  await requireAdminPage();
  const [t, options] = await Promise.all([
    getTranslations("AdminLearn"),
    listProductOptions(),
  ]);
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold">{t("newTutorial")}</h1>
      <TutorialForm
        initial={emptyTutorialForm()}
        products={options.map((p) => ({
          id: p.id,
          name: pickTranslation(p.translations, locale)?.name ?? p.slug,
        }))}
      />
    </>
  );
}
