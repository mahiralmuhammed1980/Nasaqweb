import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";

const PUBLISHED = { status: "PUBLISHED" } as const;

const productRef = {
  select: {
    id: true,
    slug: true,
    type: true,
    coverImage: true,
    translations: true,
  },
} as const;

export const tutorialInclude = {
  translations: true,
  product: productRef,
} satisfies Prisma.TutorialInclude;

export const articleInclude = {
  translations: true,
  product: productRef,
} satisfies Prisma.ArticleInclude;

export type TutorialItem = Prisma.TutorialGetPayload<{
  include: typeof tutorialInclude;
}>;
export type ArticleItem = Prisma.ArticleGetPayload<{
  include: typeof articleInclude;
}>;

export async function listTutorials(productSlug?: string) {
  return db.tutorial.findMany({
    where: {
      ...PUBLISHED,
      ...(productSlug ? { product: { slug: productSlug } } : {}),
    },
    orderBy: [{ sortOrder: "asc" }, { publishedAt: "desc" }],
    include: tutorialInclude,
  });
}

export async function listArticles(productSlug?: string) {
  return db.article.findMany({
    where: {
      ...PUBLISHED,
      ...(productSlug ? { product: { slug: productSlug } } : {}),
    },
    orderBy: { publishedAt: "desc" },
    include: articleInclude,
  });
}

export async function getPublishedTutorial(slug: string) {
  return db.tutorial.findFirst({
    where: { slug, ...PUBLISHED },
    include: tutorialInclude,
  });
}

export async function getPublishedArticle(slug: string) {
  return db.article.findFirst({
    where: { slug, ...PUBLISHED },
    include: articleInclude,
  });
}

/** فيديوهات تالية: نفس التطبيق أولاً ثم البقية، دون الحالي. */
export async function listNextTutorials(
  current: { id: string; productId: string | null },
  take = 3,
) {
  const rows = await db.tutorial.findMany({
    where: { ...PUBLISHED, id: { not: current.id } },
    orderBy: [{ sortOrder: "asc" }, { publishedAt: "desc" }],
    include: tutorialInclude,
  });
  const same = rows.filter(
    (r) => current.productId && r.productId === current.productId,
  );
  const rest = rows.filter((r) => !same.includes(r));
  return [...same, ...rest].slice(0, take);
}

/** ما يخص تطبيقاً في صفحة المنتج. */
export async function listLearnForProduct(productId: string) {
  const [tutorials, articles] = await Promise.all([
    db.tutorial.findMany({
      where: { ...PUBLISHED, productId },
      orderBy: [{ sortOrder: "asc" }, { publishedAt: "desc" }],
      take: 6,
      include: tutorialInclude,
    }),
    db.article.findMany({
      where: { ...PUBLISHED, productId },
      orderBy: { publishedAt: "desc" },
      take: 6,
      include: articleInclude,
    }),
  ]);
  return { tutorials, articles };
}

export async function listPublishedLearnSlugs() {
  const [tutorials, articles] = await Promise.all([
    db.tutorial.findMany({
      where: PUBLISHED,
      select: { slug: true, updatedAt: true },
    }),
    db.article.findMany({
      where: PUBLISHED,
      select: { slug: true, updatedAt: true },
    }),
  ]);
  return { tutorials, articles };
}

/** قراءات الإدارة؛ تُستدعى فقط بعد requireAdminPage. */
export async function listTutorialsForAdmin() {
  return db.tutorial.findMany({
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
    include: tutorialInclude,
  });
}

export async function getTutorialForAdmin(id: string) {
  return db.tutorial.findUnique({
    where: { id },
    include: { translations: true },
  });
}

export async function listArticlesForAdmin() {
  return db.article.findMany({
    orderBy: { updatedAt: "desc" },
    include: articleInclude,
  });
}

export async function getArticleForAdmin(id: string) {
  return db.article.findUnique({
    where: { id },
    include: { translations: true },
  });
}

/** تطبيقات منشورة لها محتوى تعليمي منشور (لفلتر صفحة التعلّم). */
export async function listLearnFilterProducts() {
  return db.product.findMany({
    where: {
      status: "PUBLISHED",
      OR: [
        { tutorials: { some: { status: "PUBLISHED" } } },
        { articles: { some: { status: "PUBLISHED" } } },
      ],
    },
    orderBy: { sortOrder: "asc" },
    select: { id: true, slug: true, translations: true },
  });
}
