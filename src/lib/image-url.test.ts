import { describe, expect, it } from "vitest";
import { isAllowedImageUrl } from "./image-url";

const R2 = "https://pub-abc.r2.dev";

describe("isAllowedImageUrl", () => {
  it("يقبل المسارات المحلية فقط كمسارات نسبية", () => {
    expect(isAllowedImageUrl("/images/a.png", R2)).toBe(true);
    expect(isAllowedImageUrl("//evil.test/a.png", R2)).toBe(false);
    expect(isAllowedImageUrl("/\\evil.test/a.png", R2)).toBe(false);
  });
  it("يقبل https من أصل R2 فقط", () => {
    expect(isAllowedImageUrl(`${R2}/uploads/a.webp`, R2)).toBe(true);
    expect(isAllowedImageUrl("https://evil.test/a.png", R2)).toBe(false);
    expect(
      isAllowedImageUrl("https://pub-abc.r2.dev.evil.test/a.png", R2),
    ).toBe(false);
    expect(isAllowedImageUrl("http://pub-abc.r2.dev/a.png", R2)).toBe(false);
  });
  it("يرفض data: وjavascript: وغير المضبوط", () => {
    expect(isAllowedImageUrl("data:image/png;base64,AAAA", R2)).toBe(false);
    expect(isAllowedImageUrl("javascript:alert(1)", R2)).toBe(false);
    expect(isAllowedImageUrl("https://x.test/a.png", undefined)).toBe(false);
  });
});
