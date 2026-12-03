import { gunzipSync } from "node:zlib";
import { test, expect, type Request } from "@playwright/test";

// يعتمد على بناء بمفتاح PostHog وهمي ومضيف وهمي (انظر ci.yml): كل طلب لذلك المضيف نعترضه ونحصيه.
const POSTHOG_HOST = "posthog.e2e.test";

// هذه الاختبارات تبدأ بلا أي قرار محفوظ
// وكيل مستخدم عادي: PostHog يسقط أحداث المتصفحات «الروبوتية» (HeadlessChrome) افتراضياً
test.use({
  storageState: { cookies: [], origins: [] },
  userAgent:
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36",
});

/** جسم طلب PostHog كنص: يفك gzip وترميز `data=<base64>` (أيّهما استُعمل). */
function bodyOf(request: Request): string {
  const buffer = request.postDataBuffer();
  if (!buffer) return "";
  let text: string;
  try {
    text = gunzipSync(buffer).toString("utf8");
  } catch {
    text = buffer.toString("utf8");
  }
  const encoded = /^data=([^&]*)/.exec(text.trim())?.[1];
  if (!encoded) return text;
  try {
    return Buffer.from(decodeURIComponent(encoded), "base64").toString("utf8");
  } catch {
    return text;
  }
}

async function trackPostHog(page: import("@playwright/test").Page) {
  const requests: Request[] = [];
  // PostHog يعدّ navigator.webdriver دليل روبوت ويسقط الأحداث
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "webdriver", { get: () => false }),
  );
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
    await page.goto("/en/products/desktop-accounting");
    await page.getByRole("button", { name: "Accept all" }).click();
    // ما سبق القبول لا يُتتبَّع (يُسقط عمداً)؛ نعيد التحميل بعد القبول
    await page.reload();
    // الأحداث تُجمَّع ويُرسل الدفق بعد ثوانٍ؛ ننتظر ظهور الحدث المخصّص
    await expect
      .poll(() => requests.map(bodyOf).join("\n"), { timeout: 15_000 })
      .toContain("product_viewed");
    const bodies = requests.map(bodyOf).join("\n");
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
    const bodies = requests.map(bodyOf).join("\n");
    // طلبات flags قد تحمل عنوان الصفحة؛ المهم ألا يُلتقط أي حدث
    expect(bodies).not.toContain("$pageview");
    expect(bodies).not.toContain('"event"');
  });

  test("الأحداث المخصّصة تصل بخصائصها: product_viewed ثم order_cta_clicked ثم search_performed", async ({
    page,
    context,
  }) => {
    await context.addCookies([
      {
        name: "consent",
        value: encodeURIComponent(JSON.stringify({ v: 1, analytics: true })),
        url: "http://localhost:3000",
      },
    ]);
    const requests = await trackPostHog(page);
    const all = () => requests.map(bodyOf).join("\n");
    await page.goto("/en/products/desktop-accounting");
    await expect.poll(all, { timeout: 15_000 }).toContain("product_viewed");
    expect(all()).toContain('"product_type":"EXE"');

    await page.getByRole("link", { name: "Order now" }).first().click();
    await expect.poll(all, { timeout: 15_000 }).toContain("order_cta_clicked");
    expect(all()).toContain('"location":"hero"');

    await page.goto("/en/products?q=kitchen");
    await expect.poll(all, { timeout: 15_000 }).toContain("search_performed");
    expect(all()).toContain('"query":"kitchen"');
    expect(all()).not.toMatch(/@example\.test/i);
  });
});
