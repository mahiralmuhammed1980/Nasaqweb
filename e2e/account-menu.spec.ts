import { test, expect } from "@playwright/test";
import { cleanupUsers, loginAs } from "./helpers";

test.afterAll(cleanupUsers);

test.describe("قائمة الحساب", () => {
  test("تُغلق بالنقر خارجها وبـ Esc وبعد اختيار عنصر", async ({
    page,
    context,
  }) => {
    await loginAs(context, "ADMIN");
    await page.goto("/en");
    const toggle = page.getByRole("button", { name: "E2E" });
    const dashboard = page.getByRole("link", { name: "Dashboard" });

    await toggle.click();
    await expect(dashboard).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-expanded", "true");

    // نقر خارجها
    await page.getByRole("heading", { level: 1 }).click();
    await expect(dashboard).toBeHidden();
    await expect(toggle).toHaveAttribute("aria-expanded", "false");

    // Esc
    await toggle.click();
    await expect(dashboard).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dashboard).toBeHidden();

    // اختيار عنصر ينقل للصفحة ويغلق القائمة
    await toggle.click();
    await dashboard.click();
    await expect(page).toHaveURL(/\/en\/admin$/);
    await expect(page.getByRole("link", { name: "Dashboard" })).toBeHidden();
  });
});

test.describe("الصفحة الرئيسية للإدارة", () => {
  test("أزرار إضافة سريعة وعدّادات الوارد", async ({ page, context }) => {
    await loginAs(context, "ADMIN");
    await page.goto("/en/admin");
    await expect(page.getByRole("heading", { name: "Inbox" })).toBeVisible();
    await expect(page.getByText("New orders")).toBeVisible();
    await expect(page.getByText("New messages")).toBeVisible();
    for (const [name, url] of [
      ["New app", /\/admin\/products\/new$/],
      ["New offer", /\/admin\/offers\/new$/],
      ["New hardware", /\/admin\/hardware\/new$/],
    ] as const) {
      await page.goto("/en/admin");
      await page.getByRole("link", { name }).click();
      await expect(page).toHaveURL(url);
    }
  });
});
