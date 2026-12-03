import { describe, expect, it } from "vitest";
import { extractToc, readingMinutes } from "./reading-time";

describe("readingMinutes", () => {
  it("returns at least 1", () => expect(readingMinutes("")).toBe(1));
  it("scales with words", () =>
    expect(readingMinutes("كلمة ".repeat(450))).toBe(3));
  it("ignores code blocks", () =>
    expect(readingMinutes("```\n" + "x ".repeat(1000) + "\n```")).toBe(1));
});

describe("extractToc", () => {
  it("extracts h2/h3 with unique ids and skips code", () => {
    const toc = extractToc(
      "# T\n## مقدمة\ntext\n### تفصيل\n```\n## no\n```\n## مقدمة\n",
    );
    expect(toc.map((t) => t.id)).toEqual(["مقدمة", "تفصيل", "مقدمة-1"]);
    expect(toc[1]?.level).toBe(3);
  });
});
