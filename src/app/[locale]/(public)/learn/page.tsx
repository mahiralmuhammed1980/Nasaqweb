import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { ArticleCard, TutorialCard } from "@/components/learn/learn-cards";
import { Link } from "@/i18n/navigation";
import { isLocale } from "@/i18n/routing";
import { pickTranslation } from "@/lib/localized";
import { localizedAlternates } from "@/lib/seo";
import {
  listArticles,
  listLearnFilterProducts,
  listTutorials,
} from "@/server/queries/learn";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const t = await getTranslations({ locale, namespace: "Learn" });
  return {
    title: t("title"),
    description: t("description"),
    alternates: localizedAlternates(locale, "/learn"),
  };
}

const first = (v: string | string[] | undefined) =>
  Array.isArray(v) ? v[0] : v;

export default async function LearnPage({ params, searchParams }: Props) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const sp = await searchParams;
  const tab = first(sp.tab) === "articles" ? "articles" : "videos";
  const app = first(sp.app)?.slice(0, 80) || undefined;
  const t = await getTranslations("Learn");

  const [products, tutorials, articles] = await Promise.all([
    listLearnFilterProducts(),
    tab === "videos" ? listTutorials(app) : Promise.resolve([]),
    tab === "articles" ? listArticles(app) : Promise.resolve([]),
  ]);

  const href = (nextTab: string, nextApp?: string) => {
    const q = new URLSearchParams({ tab: nextTab });
    if (nextApp) q.set("app", nextApp);
    return `/learn?${q.toString()}`;
  };
  const pill = (active: boolean) =>
    `rounded-full border px-4 py-1.5 text-sm ${
      active
        ? "bg-primary text-primary-foreground border-primary"
        : "border-border hover:bg-muted"
    }`;
  const items = tab === "videos" ? tutorials : articles;

  return (
    <section className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-3xl font-bold">{t("title")}</h1>
      <p className="text-muted-foreground mt-2">{t("description")}</p>

      <nav aria-label={t("tabs")} className="mt-6 flex flex-wrap gap-2">
        <Link
          href={href("videos", app)}
          className={pill(tab === "videos")}
          aria-current={tab === "videos" ? "page" : undefined}
        >
          {t("videos")}
        </Link>
        <Link
          href={href("articles", app)}
          className={pill(tab === "articles")}
          aria-current={tab === "articles" ? "page" : undefined}
        >
          {t("articles")}
        </Link>
      </nav>

      <nav aria-label={t("filterByApp")} className="mt-3 flex flex-wrap gap-2">
        <Link href={href(tab)} className={pill(!app)}>
          {t("allApps")}
        </Link>
        {products.map((p) => (
          <Link
            key={p.id}
            href={href(tab, p.slug)}
            className={pill(app === p.slug)}
          >
            {pickTranslation(p.translations, locale)?.name ?? p.slug}
          </Link>
        ))}
      </nav>

      {items.length === 0 ? (
        <p className="text-muted-foreground mt-10">{t("empty")}</p>
      ) : (
        <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {tab === "videos"
            ? tutorials.map((tutorial) => (
                <li key={tutorial.id}>
                  <TutorialCard tutorial={tutorial} locale={locale} />
                </li>
              ))
            : articles.map((article) => (
                <li key={article.id}>
                  <ArticleCard article={article} locale={locale} />
                </li>
              ))}
        </ul>
      )}
    </section>
  );
}
