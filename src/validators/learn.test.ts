import { describe, expect, it } from "vitest";
import { articleSchema, tutorialSchema } from "./learn";

const tr = { title: "عنوان", description: "" };
const baseTutorial = {
  slug: "intro",
  productId: null,
  videoProvider: "YOUTUBE" as const,
  videoId: "dQw4w9WgXcQ",
  durationSec: null,
  visibility: "PUBLIC" as const,
  status: "DRAFT" as const,
  ar: tr,
  en: { title: "", description: "" },
};
const art = {
  title: "",
  excerpt: "",
  body: "",
  seoTitle: "",
  seoDescription: "",
};
const baseArticle = {
  slug: "post",
  productId: null,
  coverImage: "",
  status: "DRAFT" as const,
  ar: { ...art, title: "مقال" },
  en: art,
};

describe("tutorialSchema", () => {
  it("accepts valid", () =>
    expect(tutorialSchema.safeParse(baseTutorial).success).toBe(true));
  it("rejects bad video id", () =>
    expect(
      tutorialSchema.safeParse({ ...baseTutorial, videoId: "x" }).success,
    ).toBe(false));
  it("requires arabic title", () =>
    expect(
      tutorialSchema.safeParse({ ...baseTutorial, ar: { ...tr, title: "" } })
        .success,
    ).toBe(false));
});

describe("articleSchema", () => {
  it("accepts draft without body", () =>
    expect(articleSchema.safeParse(baseArticle).success).toBe(true));
  it("requires body to publish", () =>
    expect(
      articleSchema.safeParse({ ...baseArticle, status: "PUBLISHED" }).success,
    ).toBe(false));
  it("rejects foreign cover url", () =>
    expect(
      articleSchema.safeParse({
        ...baseArticle,
        coverImage: "https://evil.example/x.png",
      }).success,
    ).toBe(false));
});
