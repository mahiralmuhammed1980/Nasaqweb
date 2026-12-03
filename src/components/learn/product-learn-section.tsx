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
  // قسم تكميلي: تعذّر قراءته (مثلاً جداول لم تُرحَّل بعد في معاينة) لا يُسقط صفحة التطبيق
  const learn = await listLearnForProduct(productId).catch((error: unknown) => {
    console.error(
      "[learn] product section failed",
      error instanceof Error ? error.name : "unknown",
    );
    return null;
  });
  if (!learn) return null;
  const { tutorials, articles } = learn;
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
