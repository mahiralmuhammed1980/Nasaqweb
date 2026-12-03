import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { TutorialForm } from "@/components/admin/tutorial-form";
import { isLocale } from "@/i18n/routing";
import { tutorialToFormValues } from "@/lib/admin/learn-form-values";
import { requireAdminPage } from "@/lib/auth/page-guards";
import { pickTranslation } from "@/lib/localized";
import { listProductOptions } from "@/server/queries/admin-offers-hardware";
import { getTutorialForAdmin } from "@/server/queries/learn";

export default async function EditTutorialPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  await requireAdminPage();
  const [t, item, options] = await Promise.all([
    getTranslations("AdminLearn"),
    getTutorialForAdmin(id),
    listProductOptions(),
  ]);
  if (!item) notFound();
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold">
        {t("editTutorial", {
          name: pickTranslation(item.translations, locale)?.title ?? item.slug,
        })}
      </h1>
      <TutorialForm
        initial={tutorialToFormValues(item)}
        products={options.map((p) => ({
          id: p.id,
          name: pickTranslation(p.translations, locale)?.name ?? p.slug,
        }))}
      />
    </>
  );
}
