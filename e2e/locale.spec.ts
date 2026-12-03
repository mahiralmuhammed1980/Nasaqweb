import { test, expect } from "@playwright/test";

test("/ar يعرض rtl و/en يعرض ltr", async ({ page }) => {
  await page.goto("/ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await page.goto("/en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("المبدّل يحافظ على الصفحة الحالية", async ({ page }) => {
  await page.goto("/ar/nonexistent?x=1");
  await expect(page.getByRole("link", { name: /English/ })).toHaveAttribute(
    "href",
    /\/en\/nonexistent\?x=1/,
  );
});

test.describe("ترويسات الأمان", () => {
  test("الصفحات تعيد ترويسات منع التضمين وnosniff وسياسة Referer", async ({
    request,
  }) => {
    const response = await request.get("/ar");
    const h = response.headers();
    expect(h["x-frame-options"]).toBe("DENY");
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(h["x-content-type-options"]).toBe("nosniff");
    expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["permissions-policy"]).toContain("camera=()");
    expect(h["x-powered-by"]).toBeUndefined();
  });

  test("رابط إلغاء الاشتراك بلا Referer", async ({ request }) => {
    const response = await request.get("/ar/unsubscribe/anything");
    expect(response.headers()["referrer-policy"]).toBe("no-referrer");
  });
});
