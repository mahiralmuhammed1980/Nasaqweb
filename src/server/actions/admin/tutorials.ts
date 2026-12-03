"use server";

import { db } from "@/lib/db";
import { articleSchema, tutorialSchema } from "@/validators/learn";
import { idSchema } from "@/validators/product";
import { readingMinutes } from "@/lib/reading-time";
import { revalidateLearn } from "@/server/revalidate";
import { ActionError, adminAction } from "./admin-action";

const LOCALES = ["ar", "en"] as const;

async function productSlug(id: string | null) {
  if (!id) return null;
  const p = await db.product.findUnique({
    where: { id },
    select: { slug: true },
  });
  if (!p) throw new ActionError("PRODUCT_NOT_FOUND");
  return p.slug;
}

const saveTutorialAction = adminAction(
  tutorialSchema,
  async (input) => {
    const owner = await db.tutorial.findUnique({
      where: { slug: input.slug },
      select: { id: true },
    });
    if (owner && owner.id !== input.id) throw new ActionError("SLUG_TAKEN");
    const previous = input.id
      ? await db.tutorial.findUnique({
          where: { id: input.id },
          select: {
            slug: true,
            publishedAt: true,
            product: { select: { slug: true } },
          },
        })
      : null;
    if (input.id && !previous) throw new ActionError("NOT_FOUND");
    const newProduct = await productSlug(input.productId);

    const data = {
      slug: input.slug,
      productId: input.productId,
      videoProvider: input.videoProvider,
      videoId: input.videoId,
      durationSec: input.durationSec,
      visibility: input.visibility,
      status: input.status,
      publishedAt:
        input.status === "PUBLISHED"
          ? (previous?.publishedAt ?? new Date())
          : (previous?.publishedAt ?? null),
    };

    const saved = await db.$transaction(async (tx) => {
      const row = input.id
        ? await tx.tutorial.update({ where: { id: input.id }, data })
        : await tx.tutorial.create({ data });
      for (const locale of LOCALES) {
        const tr = input[locale];
        if (locale === "en" && !tr.title) {
          await tx.tutorialTranslation.deleteMany({
            where: { tutorialId: row.id, locale },
          });
          continue;
        }
        await tx.tutorialTranslation.upsert({
          where: { tutorialId_locale: { tutorialId: row.id, locale } },
          update: tr,
          create: { tutorialId: row.id, locale, ...tr },
        });
      }
      return row;
    });

    revalidateLearn(
      "videos",
      [saved.slug, previous?.slug],
      [newProduct, previous?.product?.slug],
    );
    return { id: saved.id, slug: saved.slug };
  },
  { action: "SAVE", entity: "Tutorial" },
);

const deleteTutorialAction = adminAction(
  idSchema,
  async ({ id }) => {
    const item = await db.tutorial.findUnique({
      where: { id },
      select: { slug: true, product: { select: { slug: true } } },
    });
    if (!item) throw new ActionError("NOT_FOUND");
    await db.tutorial.delete({ where: { id } });
    revalidateLearn("videos", [item.slug], [item.product?.slug]);
    return { id };
  },
  { action: "DELETE", entity: "Tutorial" },
);

const saveArticleAction = adminAction(
  articleSchema,
  async (input, { admin }) => {
    const owner = await db.article.findUnique({
      where: { slug: input.slug },
      select: { id: true },
    });
    if (owner && owner.id !== input.id) throw new ActionError("SLUG_TAKEN");
    const previous = input.id
      ? await db.article.findUnique({
          where: { id: input.id },
          select: {
            slug: true,
            publishedAt: true,
            authorId: true,
            product: { select: { slug: true } },
          },
        })
      : null;
    if (input.id && !previous) throw new ActionError("NOT_FOUND");
    const newProduct = await productSlug(input.productId);

    const data = {
      slug: input.slug,
      productId: input.productId,
      coverImage: input.coverImage || null,
      status: input.status,
      readingMinutes: readingMinutes(input.ar.body),
      authorId: previous?.authorId ?? admin.id,
      publishedAt:
        input.status === "PUBLISHED"
          ? (previous?.publishedAt ?? new Date())
          : (previous?.publishedAt ?? null),
    };

    const saved = await db.$transaction(async (tx) => {
      const row = input.id
        ? await tx.article.update({ where: { id: input.id }, data })
        : await tx.article.create({ data });
      for (const locale of LOCALES) {
        const raw = input[locale];
        if (locale === "en" && !raw.title) {
          await tx.articleTranslation.deleteMany({
            where: { articleId: row.id, locale },
          });
          continue;
        }
        const tr = {
          title: raw.title,
          excerpt: raw.excerpt,
          body: raw.body,
          seoTitle: raw.seoTitle || null,
          seoDescription: raw.seoDescription || null,
        };
        await tx.articleTranslation.upsert({
          where: { articleId_locale: { articleId: row.id, locale } },
          update: tr,
          create: { articleId: row.id, locale, ...tr },
        });
      }
      return row;
    });

    revalidateLearn(
      "articles",
      [saved.slug, previous?.slug],
      [newProduct, previous?.product?.slug],
    );
    return { id: saved.id, slug: saved.slug };
  },
  { action: "SAVE", entity: "Article" },
);

const deleteArticleAction = adminAction(
  idSchema,
  async ({ id }) => {
    const item = await db.article.findUnique({
      where: { id },
      select: { slug: true, product: { select: { slug: true } } },
    });
    if (!item) throw new ActionError("NOT_FOUND");
    await db.article.delete({ where: { id } });
    revalidateLearn("articles", [item.slug], [item.product?.slug]);
    return { id };
  },
  { action: "DELETE", entity: "Article" },
);

export async function saveTutorial(input: unknown) {
  return saveTutorialAction(input);
}
export async function deleteTutorial(input: unknown) {
  return deleteTutorialAction(input);
}
export async function saveArticle(input: unknown) {
  return saveArticleAction(input);
}
export async function deleteArticle(input: unknown) {
  return deleteArticleAction(input);
}
