import type { MetadataRoute } from "next";
import { locales } from "@/i18n/routing";
import { absoluteUrl, localizedAlternates } from "@/lib/seo";
import { listPublishedLearnSlugs } from "@/server/queries/learn";
import { listPublishedHardwareSlugs } from "@/server/queries/hardware";
import { listPublishedProductSlugs } from "@/server/queries/products";

// ديناميكي: المنشور فقط، ويعكس النشر والإخفاء فوراً.
export const dynamic = "force-dynamic";

function entry(path: string, lastModified?: Date): MetadataRoute.Sitemap {
  return locales.map((locale) => ({
    url: absoluteUrl(locale, path),
    lastModified,
    alternates: { languages: localizedAlternates(locale, path).languages },
  }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, hardware, learn] = await Promise.all([
    listPublishedProductSlugs(),
    listPublishedHardwareSlugs(),
    listPublishedLearnSlugs(),
  ]);
  return [
    ...entry(""),
    ...entry("/products"),
    ...entry("/offers"),
    ...entry("/hardware"),
    ...entry("/learn"),
    ...entry("/about"),
    ...entry("/privacy"),
    ...entry("/terms"),
    ...products.flatMap((p) => entry(`/products/${p.slug}`, p.updatedAt)),
    ...hardware.flatMap((h) => entry(`/hardware/${h.slug}`, h.updatedAt)),
    ...learn.tutorials.flatMap((x) =>
      entry(`/learn/videos/${x.slug}`, x.updatedAt),
    ),
    ...learn.articles.flatMap((x) =>
      entry(`/learn/articles/${x.slug}`, x.updatedAt),
    ),
  ];
}
