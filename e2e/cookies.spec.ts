import { test, expect, type Request } from "@playwright/test";

// يعتمد على بناء بمفتاح PostHog وهمي ومضيف وهمي (انظر ci.yml): كل طلب لذلك المضيف نعترضه ونحصيه.
const POSTHOG_HOST = "posthog.e2e.test";

// هذه الاختبارات تبدأ بلا أي قرار محفوظ
test.use({ storageState: { cookies: [], origins: [] } });

async function trackPostHog(page: import("@playwright/test").Page) {
  const requests: Request[] = [];
  await page.route(`**://${POSTHOG_HOST}/**`, async (route) => {
    requests.push(route.request());
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: "{}",
    });
  });
  return requests;
}

test.describe("شريط الكوكيز وPostHog", () => {
  test("قبل أي قرار: الشريط ظاهر ولا طلب شبكة إلى PostHog ولا ملف له", async ({
    page,
  }) => {
    const requests = await trackPostHog(page);
    const scripts: string[] = [];
    page.on("request", (r) => {
      if (/posthog/i.test(r.url())) scripts.push(r.url());
    });
    await page.goto("/ar/products");
    await expect(page.getByTestId("cookie-banner")).toBeVisible();
    await page.waitForTimeout(1500);
    expect(requests).toHaveLength(0);
    expect(scripts).toEqual([]);
  });

  test("الرفض: يختفي الشريط، وكوكي consent بقيمة false، ولا طلبات حتى بعد التنقل", async ({
    page,
    context,
  }) => {
    const requests = await trackPostHog(page);
    await page.goto("/en/products");
    await page.getByRole("button", { name: "Reject" }).click();
    await expect(page.getByTestId("cookie-banner")).toHaveCount(0);
    const consent = (await context.cookies()).find((c) => c.name === "consent");
    expect(JSON.parse(decodeURIComponent(consent?.value ?? "{}"))).toEqual({
      v: 1,
      analytics: false,
    });
    await page.goto("/en/offers");
    await page.waitForTimeout(1000);
    expect(requests).toHaveLength(0);
    // القرار محفوظ: لا يعود الشريط
    await expect(page.getByTestId("cookie-banner")).toHaveCount(0);
  });

  test("القبول: تبدأ الطلبات إلى PostHog وأحداثها بلا بريد ولا هاتف", async ({
    page,
  }) => {
    const requests = await trackPostHog(page);
    await page.goto("/en/products");
    await page.getByRole("button", { name: "Accept all" }).click();
    await expect
      .poll(() => requests.length, { timeout: 10_000 })
      .toBeGreaterThan(0);
    await page.goto("/en/products/desktop-accounting");
    await page.waitForTimeout(1500);
    const bodies = requests
      .map((r) => r.postData() ?? "")
      .filter(Boolean)
      .join("\n");
    expect(bodies).not.toMatch(/@example\.test|"email"|"phone"/i);
  });

  test("التخصيص: التحليل غير محدد مسبقاً، والضرورية مفعّلة ومعطّلة التعديل", async ({
    page,
  }) => {
    await page.goto("/en");
    await page.getByRole("button", { name: "Customize" }).click();
    await expect(
      page.getByRole("checkbox", { name: /Analytics/ }),
    ).not.toBeChecked();
    const necessary = page.getByRole("checkbox", { name: /Essential/ });
    await expect(necessary).toBeChecked();
    await expect(necessary).toBeDisabled();
    await page.getByRole("button", { name: "Save my choice" }).click();
    await expect(page.getByTestId("cookie-banner")).toHaveCount(0);
  });

  test("إعدادات الكوكيز في التذييل تعيد فتح الشريط، والسحب بعد القبول يوقف الطلبات", async ({
    page,
  }) => {
    const requests = await trackPostHog(page);
    await page.goto("/en/products");
    await page.getByRole("button", { name: "Accept all" }).click();
    await expect
      .poll(() => requests.length, { timeout: 10_000 })
      .toBeGreaterThan(0);

    await page.getByRole("button", { name: "Cookie settings" }).click();
    await expect(page.getByTestId("cookie-banner")).toBeVisible();
    await expect(
      page.getByRole("checkbox", { name: /Analytics/ }),
    ).toBeChecked();
    await page.getByRole("checkbox", { name: /Analytics/ }).uncheck();
    await page.getByRole("button", { name: "Save my choice" }).click();
    await page.waitForTimeout(1500);
    const before = requests.length;
    await page.goto("/en/offers");
    await page.waitForTimeout(2000);
    expect(requests.length).toBe(before);
  });

  test("لا تتبّع داخل /admin", async ({ page, context }) => {
    const { loginAs } = await import("./helpers");
    await loginAs(context, "ADMIN");
    await context.addCookies([
      {
        name: "consent",
        value: encodeURIComponent(JSON.stringify({ v: 1, analytics: true })),
        url: "http://localhost:3000",
      },
    ]);
    const requests = await trackPostHog(page);
    await page.goto("/en/admin");
    await page.waitForTimeout(2500);
    const bodies = requests.map((r) => r.postData() ?? "").join("\n");
    expect(bodies).not.toContain("$pageview");
    expect(bodies).not.toContain("/admin");
  });
});
