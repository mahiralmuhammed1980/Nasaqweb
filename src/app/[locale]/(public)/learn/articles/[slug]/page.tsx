import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { ArticleReadTracker } from "@/components/consent/tracking";
import { OrderLauncher } from "@/components/forms/order-launcher";
import { AppImage } from "@/components/ui/app-image";
import { Markdown } from "@/components/ui/markdown";
import { Link } from "@/i18n/navigation";
import { isLocale } from "@/i18n/routing";
import { pickTranslation } from "@/lib/localized";
import { extractToc } from "@/lib/reading-time";
import {
  absoluteAsset,
  absoluteUrl,
  breadcrumbLd,
  jsonLd,
  localizedAlternates,
} from "@/lib/seo";
import {
  getPublishedArticle,
  listPublishedLearnSlugs,
} from "@/server/queries/learn";
import { getSiteSettings } from "@/server/queries/settings";

type Props = { params: Promise<{ locale: string; slug: string }> };

export const revalidate = 3600;

export async function generateStaticParams() {
  try {
    return (await listPublishedLearnSlugs()).articles.map((a) => ({
      slug: a.slug,
    }));
  } catch {
    return [];
  }
}

const TOC_MIN_HEADINGS = 3; // الحد الأدنى للعناوين لإظهار الفهرس

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const article = await getPublishedArticle(slug);
  const tr = article && pickTranslation(article.translations, locale);
  if (!article || !tr) return {};
  return {
    title: tr.seoTitle || tr.title,
    description: tr.seoDescription || tr.excerpt || undefined,
    alternates: localizedAlternates(locale, `/learn/articles/${slug}`),
    openGraph: {
      title: tr.seoTitle || tr.title,
      description: tr.seoDescription || tr.excerpt || undefined,
      type: "article",
      url: absoluteUrl(locale, `/learn/articles/${slug}`),
      images: article.coverImage
        ? [{ url: absoluteAsset(article.coverImage) }]
        : [],
    },
  };
}

export default async function ArticlePage({ params }: Props) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const article = await getPublishedArticle(slug);
  if (!article) notFound();
  const tr = pickTranslation(article.translations, locale);
  if (!tr) notFound();

  const [t, tSite, { contact }] = await Promise.all([
    getTranslations("Learn"),
    getTranslations("Site"),
    getSiteSettings(),
  ]);
  const siteName = tSite("name");
  const toc = extractToc(tr.body);
  const url = absoluteUrl(locale, `/learn/articles/${slug}`);
  const productName = article.product
    ? pickTranslation(article.product.translations, locale)?.name
    : undefined;

  const ld = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: tr.title,
    description: tr.seoDescription || tr.excerpt || undefined,
    image: article.coverImage ? [absoluteAsset(article.coverImage)] : undefined,
    datePublished: (article.publishedAt ?? article.createdAt).toISOString(),
    dateModified: article.updatedAt.toISOString(),
    mainEntityOfPage: url,
    inLanguage: locale,
    author: { "@type": "Organization", name: siteName },
    publisher: { "@type": "Organization", name: siteName },
  };
  const crumbs = breadcrumbLd([
    { name: t("title"), url: absoluteUrl(locale, "/learn") },
    { name: tr.title, url },
  ]);

  return (
    <article className="mx-auto max-w-3xl space-y-8 px-4 py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(ld) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(crumbs) }}
      />

      <header className="space-y-3">
        <h1 className="text-3xl font-bold">{tr.title}</h1>
        <p className="text-muted-foreground text-sm">
          {t("readingTime", { n: article.readingMinutes })}
        </p>
      </header>

      {article.coverImage && (
        <div className="bg-muted relative aspect-video overflow-hidden rounded-xl">
          <AppImage
            src={article.coverImage}
            alt=""
            fill
            sizes="(min-width: 768px) 768px, 100vw"
            className="object-cover"
            priority
          />
        </div>
      )}

      {toc.length >= TOC_MIN_HEADINGS && (
        <nav
          aria-label={t("toc")}
          className="border-border bg-muted/40 rounded-xl border p-4"
        >
          <p className="font-semibold">{t("toc")}</p>
          <ul className="mt-2 space-y-1 text-sm">
            {toc.map((item) => (
              <li key={item.id} className={item.level === 3 ? "ps-4" : ""}>
                <a href={`#${item.id}`} className="text-primary underline">
                  {item.text}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}

      <Markdown withHeadingIds>{tr.body}</Markdown>
      <ArticleReadTracker
        articleId={article.id}
        productId={article.product?.id}
      />

      {article.product && productName && (
        <aside
          aria-label={t("aboutApp")}
          className="border-border space-y-3 rounded-xl border p-5"
        >
          <p className="font-semibold">
            {t("aboutApp")}{" "}
            <Link
              href={`/products/${article.product.slug}`}
              className="text-primary underline"
            >
              {productName}
            </Link>
          </p>
          <OrderLauncher
            target={{
              kind: "product",
              slug: article.product.slug,
              name: productName,
              id: article.product.id,
            }}
            location="article"
            whatsappNumber={contact.whatsapp}
            className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex h-11 items-center justify-center rounded-md px-6 text-base font-medium"
          >
            {t("orderApp")}
          </OrderLauncher>
        </aside>
      )}
    </article>
  );
}
