import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/routing";
import { localizedAlternates } from "@/lib/seo";

export type StaticPageKey = "about" | "privacy" | "terms";

type Section = { heading: string; body: string };
type Props = { params: Promise<{ locale: string }> };

/** يبني metadata وصفحة محتوى ثابتة من messages (Pages.<key>) بالعربية والإنجليزية. */
export function staticPage(key: StaticPageKey) {
  async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { locale } = await params;
    if (!isLocale(locale)) return {};
    const t = await getTranslations({ locale, namespace: `Pages.${key}` });
    return {
      title: t("title"),
      description: t("intro"),
      alternates: localizedAlternates(locale, `/${key}`),
    };
  }

  async function Page({ params }: Props) {
    const { locale } = await params;
    if (!isLocale(locale)) notFound();
    setRequestLocale(locale);
    const t = await getTranslations(`Pages.${key}`);
    const sections = t.raw("sections") as Section[];
    return (
      <article className="mx-auto max-w-3xl space-y-8 px-4 py-10">
        <header className="space-y-3">
          <h1 className="text-3xl font-bold">{t("title")}</h1>
          <p className="text-muted-foreground">{t("intro")}</p>
        </header>
        {sections.map((section) => (
          <section key={section.heading} className="space-y-2">
            <h2 className="text-xl font-semibold">{section.heading}</h2>
            <p className="leading-7">{section.body}</p>
          </section>
        ))}
      </article>
    );
  }

  return { generateMetadata, Page };
}
