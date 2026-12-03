import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { VideoFacade } from "@/components/catalog/video-facade";
import { TutorialCard } from "@/components/learn/learn-cards";
import { AppImage } from "@/components/ui/app-image";
import { Link } from "@/i18n/navigation";
import { isLocale } from "@/i18n/routing";
import { getCurrentUser } from "@/lib/auth/guards";
import { pickTranslation } from "@/lib/localized";
import {
  absoluteAsset,
  absoluteUrl,
  breadcrumbLd,
  jsonLd,
  localizedAlternates,
} from "@/lib/seo";
import { embedUrl, isoDuration, publicThumbnail } from "@/lib/video";
import {
  getPublishedTutorial,
  listNextTutorials,
} from "@/server/queries/learn";

type Props = { params: Promise<{ locale: string; slug: string }> };

// يعتمد على جلسة الزائر (فيديوهات LOGGED_IN) فهو ديناميكي.
export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};
  const tutorial = await getPublishedTutorial(slug);
  const tr = tutorial && pickTranslation(tutorial.translations, locale);
  if (!tutorial || !tr) return {};
  const poster = publicThumbnail(tutorial);
  return {
    title: tr.title,
    description: tr.description.slice(0, 160) || undefined,
    alternates: localizedAlternates(locale, `/learn/videos/${slug}`),
    openGraph: {
      title: tr.title,
      type: "video.other",
      url: absoluteUrl(locale, `/learn/videos/${slug}`),
      images: poster ? [{ url: poster }] : [],
    },
  };
}

export default async function TutorialPage({ params }: Props) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const tutorial = await getPublishedTutorial(slug);
  if (!tutorial) notFound();
  const tr = pickTranslation(tutorial.translations, locale);
  if (!tr) notFound();

  const t = await getTranslations("Learn");
  const user = await getCurrentUser();
  const locked = tutorial.visibility === "LOGGED_IN" && !user;
  const next = await listNextTutorials(tutorial);
  const productName = tutorial.product
    ? pickTranslation(tutorial.product.translations, locale)?.name
    : undefined;
  const url = absoluteUrl(locale, `/learn/videos/${slug}`);
  const poster = publicThumbnail(tutorial);

  const video = poster
    ? {
        "@context": "https://schema.org",
        "@type": "VideoObject",
        name: tr.title,
        description: tr.description || tr.title,
        thumbnailUrl: [absoluteAsset(poster)],
        uploadDate: (tutorial.publishedAt ?? tutorial.createdAt).toISOString(),
        ...(tutorial.durationSec
          ? { duration: isoDuration(tutorial.durationSec) }
          : {}),
        // فيديو المسجّلين: لا نكشف رابط التضمين في البيانات المنظمة
        ...(tutorial.visibility === "PUBLIC"
          ? {
              embedUrl:
                embedUrl(tutorial.videoProvider, tutorial.videoId) ?? undefined,
            }
          : {}),
      }
    : null;
  const crumbs = breadcrumbLd([
    { name: t("title"), url: absoluteUrl(locale, "/learn") },
    { name: tr.title, url },
  ]);

  return (
    <article className="mx-auto max-w-4xl space-y-8 px-4 py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(crumbs) }}
      />
      {video && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(video) }}
        />
      )}

      <header className="space-y-2">
        <h1 className="text-3xl font-bold">{tr.title}</h1>
        {tutorial.product && productName && (
          <p className="text-muted-foreground">
            {t("aboutApp")}{" "}
            <Link
              href={`/products/${tutorial.product.slug}`}
              className="text-primary underline"
            >
              {productName}
            </Link>
          </p>
        )}
      </header>

      {locked ? (
        <div
          data-testid="video-locked"
          className="bg-muted relative flex aspect-video items-center justify-center overflow-hidden rounded-xl"
        >
          {poster && (
            <AppImage
              src={poster}
              alt=""
              fill
              sizes="(min-width: 1024px) 66vw, 100vw"
              className="object-cover opacity-40"
            />
          )}
          <div className="bg-background relative max-w-sm space-y-3 rounded-xl p-6 text-center shadow">
            <p className="font-semibold">{t("loginRequired")}</p>
            <Link
              href={`/login?callbackUrl=${encodeURIComponent(`/${locale}/learn/videos/${slug}`)}`}
              className="bg-primary text-primary-foreground inline-flex h-10 items-center rounded-md px-5 text-sm font-medium"
            >
              {t("loginCta")}
            </Link>
          </div>
        </div>
      ) : (
        <VideoFacade
          provider={tutorial.videoProvider}
          videoId={tutorial.videoId}
          title={tr.title}
          fallbackPoster={tutorial.product?.coverImage}
          playEvent={{
            event: "tutorial_played",
            tutorialId: tutorial.id,
            productId: tutorial.product?.id,
          }}
        />
      )}

      {tr.description && (
        <p className="leading-7 whitespace-pre-line">{tr.description}</p>
      )}

      {next.length > 0 && (
        <section aria-labelledby="next-title" className="space-y-4">
          <h2 id="next-title" className="text-2xl font-bold">
            {t("nextVideos")}
          </h2>
          <ul className="grid gap-6 sm:grid-cols-3">
            {next.map((item) => (
              <li key={item.id}>
                <TutorialCard tutorial={item} locale={locale} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
