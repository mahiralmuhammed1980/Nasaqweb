import type { ArticleFormValues, TutorialFormValues } from "@/validators/learn";

type Tr = { locale: string };
const pick = <T extends Tr>(list: readonly T[], locale: "ar" | "en") =>
  list.find((t) => t.locale === locale);

export function emptyTutorialForm(): TutorialFormValues {
  return {
    slug: "",
    productId: null,
    videoProvider: "YOUTUBE",
    videoId: "",
    durationSec: null,
    visibility: "PUBLIC",
    status: "DRAFT",
    ar: { title: "", description: "" },
    en: { title: "", description: "" },
  };
}

export function tutorialToFormValues(row: {
  id: string;
  slug: string;
  productId: string | null;
  videoProvider: "YOUTUBE" | "BUNNY";
  videoId: string;
  durationSec: number | null;
  visibility: "PUBLIC" | "LOGGED_IN";
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  translations: { locale: string; title: string; description: string }[];
}): TutorialFormValues {
  const text = (l: "ar" | "en") => {
    const t = pick(row.translations, l);
    return { title: t?.title ?? "", description: t?.description ?? "" };
  };
  return {
    id: row.id,
    slug: row.slug,
    productId: row.productId,
    videoProvider: row.videoProvider,
    videoId: row.videoId,
    durationSec: row.durationSec,
    visibility: row.visibility,
    status: row.status,
    ar: text("ar"),
    en: text("en"),
  };
}

const emptyArticleText = {
  title: "",
  excerpt: "",
  body: "",
  seoTitle: "",
  seoDescription: "",
};

export function emptyArticleForm(): ArticleFormValues {
  return {
    slug: "",
    productId: null,
    coverImage: "",
    status: "DRAFT",
    ar: { ...emptyArticleText },
    en: { ...emptyArticleText },
  };
}

export function articleToFormValues(row: {
  id: string;
  slug: string;
  productId: string | null;
  coverImage: string | null;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  translations: {
    locale: string;
    title: string;
    excerpt: string;
    body: string;
    seoTitle: string | null;
    seoDescription: string | null;
  }[];
}): ArticleFormValues {
  const text = (l: "ar" | "en") => {
    const t = pick(row.translations, l);
    return {
      title: t?.title ?? "",
      excerpt: t?.excerpt ?? "",
      body: t?.body ?? "",
      seoTitle: t?.seoTitle ?? "",
      seoDescription: t?.seoDescription ?? "",
    };
  };
  return {
    id: row.id,
    slug: row.slug,
    productId: row.productId,
    coverImage: row.coverImage ?? "",
    status: row.status,
    ar: text("ar"),
    en: text("en"),
  };
}
