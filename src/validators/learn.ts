import "@/lib/zod-jitless";
import { z } from "zod";
import { isAllowedImageUrl } from "@/lib/image-url";
import { isValidVideoId } from "@/lib/video";
import { SLUG_PATTERN } from "./product";

const slug = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "required")
  .max(80)
  .regex(SLUG_PATTERN, "invalidSlug");

const optionalId = z.string().min(1).max(40).nullable();

const tutorialTranslation = z.object({
  title: z.string().trim().max(160),
  description: z.string().trim().max(5000),
});

export const tutorialSchema = z
  .object({
    id: z.string().min(1).max(40).optional(),
    slug,
    productId: optionalId,
    videoProvider: z.enum(["YOUTUBE", "BUNNY"]),
    videoId: z.string().trim().min(1, "required").max(120),
    durationSec: z.number().int().min(1).max(86_400).nullable(),
    visibility: z.enum(["PUBLIC", "LOGGED_IN"]),
    status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
    ar: tutorialTranslation,
    en: tutorialTranslation,
  })
  .superRefine((v, ctx) => {
    const issue = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: "custom", path, message });
    if (!v.ar.title) issue(["ar", "title"], "required");
    if (v.en.description && !v.en.title) issue(["en", "title"], "required");
    if (!isValidVideoId(v.videoProvider, v.videoId))
      issue(["videoId"], "videoInvalid");
  });

const articleTranslation = z.object({
  title: z.string().trim().max(200),
  excerpt: z.string().trim().max(500),
  body: z.string().max(100_000),
  seoTitle: z.string().trim().max(160),
  seoDescription: z.string().trim().max(300),
});

export const articleSchema = z
  .object({
    id: z.string().min(1).max(40).optional(),
    slug,
    productId: optionalId,
    coverImage: z
      .string()
      .trim()
      .max(500)
      .refine((v) => v === "" || isAllowedImageUrl(v), "invalidUrl"),
    status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
    ar: articleTranslation,
    en: articleTranslation,
  })
  .superRefine((v, ctx) => {
    const issue = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: "custom", path, message });
    if (!v.ar.title) issue(["ar", "title"], "required");
    if (v.status === "PUBLISHED" && !v.ar.body.trim())
      issue(["ar", "body"], "required");
    if ((v.en.body || v.en.excerpt) && !v.en.title)
      issue(["en", "title"], "required");
  });

export type TutorialInput = z.infer<typeof tutorialSchema>;
export type TutorialFormValues = z.input<typeof tutorialSchema>;
export type ArticleInput = z.infer<typeof articleSchema>;
export type ArticleFormValues = z.input<typeof articleSchema>;
