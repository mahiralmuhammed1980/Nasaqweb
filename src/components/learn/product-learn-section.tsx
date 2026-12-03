import { getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { listLearnForProduct } from "@/server/queries/learn";
import { ArticleCard, TutorialCard } from "./learn-cards";

/** قسم «تعلّم الاستخدام» في صفحة التطبيق: دروسه ومقالاته المنشورة. */
export async function ProductLearnSection({
  productId,
  locale,
}: {
  productId: string;
  locale: Locale;
}) {
  const { tutorials, articles } = await listLearnForProduct(productId);
  if (tutorials.length === 0 && articles.length === 0) return null;
  const t = await getTranslations({ locale, namespace: "Learn" });
  return (
    <section aria-labelledby="learn-title" className="space-y-4">
      <h2 id="learn-title" className="text-2xl font-bold">
        {t("productSection")}
      </h2>
      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {tutorials.map((tutorial) => (
          <li key={tutorial.id}>
            <TutorialCard tutorial={tutorial} locale={locale} />
          </li>
        ))}
        {articles.map((article) => (
          <li key={article.id}>
            <ArticleCard article={article} locale={locale} />
          </li>
        ))}
      </ul>
    </section>
  );
}
