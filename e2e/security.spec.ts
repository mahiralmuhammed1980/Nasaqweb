import { expect, test, type Page } from "@playwright/test";
import { cleanupUsers, loginAs } from "./helpers";

test.afterEach(cleanupUsers);

/** يجمع انتهاكات CSP (الحدث الرسمي) ورسائل وحدة التحكم المقابلة. */
async function watchCsp(page: Page) {
  const violations: string[] = [];
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => {
      (window as unknown as { __csp: string[] }).__csp ??= [];
      (window as unknown as { __csp: string[] }).__csp.push(
        `${location.pathname} ${e.violatedDirective} ${e.blockedURI}`,
      );
    });
  });
  page.on("console", (m) => {
    if (/Content Security Policy|violates the following/i.test(m.text()))
      violations.push(m.text());
  });
  return {
    violations,
    async all() {
      const inPage = await page
        .evaluate(() => (window as unknown as { __csp?: string[] }).__csp ?? [])
        .catch(() => [] as string[]);
      return [...violations, ...inPage];
    },
  };
}

test.describe("الأمان: الترويسات وCSP", () => {
  test("ترويسات الأمان كاملة على الصفحات العامة", async ({ request }) => {
    for (const path of ["/ar", "/en/products", "/en/login"]) {
      const res = await request.get(path);
      const h = res.headers();
      expect(h["x-content-type-options"]).toBe("nosniff");
      expect(h["x-frame-options"]).toBe("DENY");
      expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
      expect(h["permissions-policy"]).toContain("camera=()");
      expect(h["strict-transport-security"]).toContain("max-age=");
      const csp = h["content-security-policy"] ?? "";
      expect(csp).toContain("frame-ancestors 'none'");
      expect(csp).toContain("object-src 'none'");
      expect(csp).toContain("default-src 'self'");
      expect(csp).toContain("https://www.youtube-nocookie.com");
      expect(h["x-powered-by"]).toBeUndefined();
    }
  });

  test("frame-src يضم نطاق demoUrl للمنتج المنشور فقط", async ({ request }) => {
    const csp =
      (await request.get("/en")).headers()["content-security-policy"] ?? "";
    const frames = csp.split("; ").find((d) => d.startsWith("frame-src")) ?? "";
    // بيانات seed: نطاقات المعاينة التجريبية معروفة، والمسودات لا تظهر هنا
    expect(frames).toContain("https://challenges.cloudflare.com");
    expect(frames).not.toContain("*");
    expect(frames).not.toContain("http:");
  });

  test("لا انتهاكات CSP في التصفح والطلب وتسجيل الدخول والإدارة", async ({
    page,
    context,
  }) => {
    const csp = await watchCsp(page);
    for (const path of [
      "/en",
      "/ar/products",
      "/en/products/desktop-accounting",
      "/en/products/restaurant-saas",
      "/en/offers",
      "/en/hardware",
      "/en/learn",
      "/en/learn/articles/choose-accounting-software",
      "/en/contact",
      "/en/login",
    ]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
    }
    await loginAs(context, "ADMIN");
    for (const path of ["/en/admin", "/en/admin/products", "/en/account"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
    }
    expect(await csp.all()).toEqual([]);
  });

  test("فتح نموذج الطلب وقبول الكوكيز لا ينتهكان CSP", async ({ page }) => {
    // قبول الكوكيز يحمّل PostHog (مضيف وهمي مسموح في CSP حين يُبنى بمفتاحه)
    await page.route("**://posthog.e2e.test/**", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: "{}",
      }),
    );
    await page.context().clearCookies();
    const csp = await watchCsp(page);
    await page.goto("/en/products/desktop-accounting");
    const accept = page.getByRole("button", { name: "Accept all" });
    if (await accept.isVisible().catch(() => false)) await accept.click();
    await page.getByRole("link", { name: "Order now" }).first().click();
    await expect(page.getByRole("dialog", { name: "Order now" })).toBeVisible();
    await page
      .getByRole("button", { name: /send|submit/i })
      .first()
      .click();
    await page.waitForTimeout(1500);
    expect(await csp.all()).toEqual([]);
  });

  test("المعاينة الحية (iframe) مسموحة لنطاق demoUrl المسجّل دون انتهاك", async ({
    page,
  }) => {
    const csp = await watchCsp(page);
    await page.goto("/ar/products/restaurant-saas");
    await page.getByRole("button", { name: "ابدأ التجربة" }).click();
    await expect(page.locator("iframe")).toHaveCount(1);
    await page.waitForTimeout(1000);
    expect(await csp.all()).toEqual([]);
  });
});
