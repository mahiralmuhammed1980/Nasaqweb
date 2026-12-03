import { getTranslations } from "next-intl/server";
import { Lock, Play } from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { pickTranslation } from "@/lib/localized";
import { formatDuration, publicThumbnail } from "@/lib/video";
import type { ArticleItem, TutorialItem } from "@/server/queries/learn";

const card =
  "group border-border bg-background relative flex flex-col overflow-hidden rounded-xl border transition-shadow focus-within:shadow-md hover:shadow-md";

export async function TutorialCard({
  tutorial,
  locale,
}: {
  tutorial: TutorialItem;
  locale: Locale;
}) {
  const t = await getTranslations({ locale, namespace: "Learn" });
  const tr = pickTranslation(tutorial.translations, locale);
  if (!tr) return null;
  const poster = publicThumbnail(tutorial);
  return (
    <article className={card}>
      <div className="bg-muted relative aspect-video">
        {poster && (
          <AppImage
            src={poster}
            alt=""
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover"
          />
        )}
        <span className="absolute inset-0 flex items-center justify-center bg-black/25">
          <span className="bg-background text-foreground flex size-12 items-center justify-center rounded-full">
            <Play className="size-5 rtl:-scale-x-100" aria-hidden />
          </span>
        </span>
        {tutorial.durationSec && (
          <span className="absolute end-2 bottom-2 rounded bg-black/75 px-2 py-0.5 text-xs text-white">
            {formatDuration(tutorial.durationSec)}
          </span>
        )}
        {tutorial.visibility === "LOGGED_IN" && (
          <span className="bg-background/90 absolute start-2 top-2 inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium">
            <Lock className="size-3" aria-hidden />
            {t("membersOnly")}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="font-semibold">
          <Link
            href={`/learn/videos/${tutorial.slug}`}
            className="after:absolute after:inset-0"
          >
            {tr.title}
          </Link>
        </h3>
        {tutorial.product && (
          <p className="text-muted-foreground text-sm">
            {pickTranslation(tutorial.product.translations, locale)?.name}
          </p>
        )}
      </div>
    </article>
  );
}

export async function ArticleCard({
  article,
  locale,
}: {
  article: ArticleItem;
  locale: Locale;
}) {
  const t = await getTranslations({ locale, namespace: "Learn" });
  const tr = pickTranslation(article.translations, locale);
  if (!tr) return null;
  return (
    <article className={card}>
      {article.coverImage && (
        <div className="bg-muted relative aspect-video">
          <AppImage
            src={article.coverImage}
            alt=""
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover"
          />
        </div>
      )}
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="font-semibold">
          <Link
            href={`/learn/articles/${article.slug}`}
            className="after:absolute after:inset-0"
          >
            {tr.title}
          </Link>
        </h3>
        {tr.excerpt && (
          <p className="text-muted-foreground line-clamp-3 text-sm">
            {tr.excerpt}
          </p>
        )}
        <p className="text-muted-foreground mt-auto text-xs">
          {t("readingTime", { n: article.readingMinutes })}
        </p>
      </div>
    </article>
  );
}
