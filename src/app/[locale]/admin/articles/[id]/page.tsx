import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { ArticleForm } from "@/components/admin/article-form";
import { isLocale } from "@/i18n/routing";
import { articleToFormValues } from "@/lib/admin/learn-form-values";
import { requireAdminPage } from "@/lib/auth/page-guards";
import { pickTranslation } from "@/lib/localized";
import { listProductOptions } from "@/server/queries/admin-offers-hardware";
import { getArticleForAdmin } from "@/server/queries/learn";

export default async function EditArticlePage({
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
    getArticleForAdmin(id),
    listProductOptions(),
  ]);
  if (!item) notFound();
  return (
    <>
      <h1 className="mb-6 text-2xl font-bold">
        {t("editArticle", {
          name: pickTranslation(item.translations, locale)?.title ?? item.slug,
        })}
      </h1>
      <ArticleForm
        initial={articleToFormValues(item)}
        products={options.map((p) => ({
          id: p.id,
          name: pickTranslation(p.translations, locale)?.name ?? p.slug,
        }))}
      />
    </>
  );
}
