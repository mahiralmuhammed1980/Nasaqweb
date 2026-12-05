import { test, expect } from "@playwright/test";
import { cleanupUsers, loginAs, pool } from "./helpers";

// يعتمد على seed: accounting-getting-started (PUBLIC)، restaurant-advanced-reports (LOGGED_IN)،
// ومقال choose-accounting-software مرتبط بـ desktop-accounting.
const MEMBERS_VIDEO_ID = "ScMzIvxBSi4";

test.afterAll(async () => {
  await pool.query(`DELETE FROM "Article" WHERE slug LIKE 'e2e-%'`);
  await cleanupUsers();
});

test.describe("مركز التعلّم", () => {
  test("القائمة تعرض الفيديوهات والمقالات وتُفلتر حسب التطبيق", async ({
    page,
  }) => {
    await page.goto("/en/learn");
    await expect(
      page.getByRole("heading", {
        name: "Getting started with the accounting app",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Advanced restaurant reports" }),
    ).toBeVisible();

    await page.getByRole("link", { name: "Articles" }).click();
    await expect(
      page.getByRole("heading", {
        name: "How to choose the right accounting software for your shop",
      }),
    ).toBeVisible();

    await page.goto("/en/learn?tab=videos&app=restaurant-saas");
    await expect(page.getByRole("heading", { level: 3 })).toHaveCount(1);
  });

  test("صفحة التطبيق فيها قسم تعلّم الاستخدام", async ({ page }) => {
    await page.goto("/ar/products/desktop-accounting");
    await expect(
      page.getByRole("heading", { name: "تعلّم الاستخدام" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "البدء مع برنامج المحاسبة" }),
    ).toBeVisible();
  });

  test("الفيديو العام: واجهة خفيفة بلا iframe قبل النقر", async ({ page }) => {
    await page.goto("/en/learn/videos/accounting-getting-started");
    await expect(page.locator("iframe")).toHaveCount(0);
    await page.getByRole("button", { name: /play/i }).click();
    await expect(page.locator("iframe")).toHaveCount(1);
  });

  test("الزائر لا يرى مشغّل فيديو المسجّلين ولا معرّفه، والمسجّل يراه", async ({
    page,
    context,
  }) => {
    await page.goto("/en/learn/videos/restaurant-advanced-reports");
    await expect(page.getByTestId("video-locked")).toBeVisible();
    await expect(page.locator("iframe")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /play/i })).toHaveCount(0);
    expect(await page.content()).not.toContain(MEMBERS_VIDEO_ID);
    await expect(
      page.getByRole("link", { name: "Log in to watch" }),
    ).toHaveAttribute("href", /\/login\?callbackUrl=/);

    // القائمة العامة لا تكشف المعرّف أيضاً
    await page.goto("/en/learn");
    expect(await page.content()).not.toContain(MEMBERS_VIDEO_ID);

    await loginAs(context, "USER");
    await page.goto("/en/learn/videos/restaurant-advanced-reports");
    await expect(page.getByTestId("video-locked")).toHaveCount(0);
    await page.getByRole("button", { name: /play/i }).click();
    await expect(page.locator("iframe")).toHaveCount(1);
  });

  test("المقال: فهرس محتويات، زر طلب التطبيق، وبيانات JSON-LD", async ({
    page,
  }) => {
    await page.goto("/en/learn/articles/choose-accounting-software");
    const toc = page.getByRole("navigation", { name: "In this article" });
    await expect(toc.getByRole("link")).toHaveCount(4);
    await expect(page.locator("h2#how-big-is-your-business")).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Order the app" }),
    ).toHaveAttribute("href", /\/order\?product=desktop-accounting/);

    const blocks = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents();
    const types = blocks.map((b) => JSON.parse(b)["@type"]);
    expect(types).toEqual(
      expect.arrayContaining(["Article", "BreadcrumbList"]),
    );
  });

  test("JSON-LD لفيديو عام يحوي VideoObject، ولفيديو المسجّلين بلا embedUrl", async ({
    page,
  }) => {
    await page.goto("/en/learn/videos/accounting-getting-started");
    const pub = (
      await page.locator('script[type="application/ld+json"]').allTextContents()
    ).map((b) => JSON.parse(b));
    const video = pub.find((b) => b["@type"] === "VideoObject");
    expect(video?.embedUrl).toContain("youtube-nocookie.com/embed/");
    expect(video?.duration).toBe("PT5M12S");

    await page.goto("/en/learn/videos/restaurant-advanced-reports");
    const html = await page.content();
    expect(html).not.toContain("youtube-nocookie.com/embed/");
  });

  test("الصفحة الرئيسية فيها Organization والصفحات الثابتة تعمل", async ({
    page,
  }) => {
    await page.goto("/en");
    const blocks = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents();
    expect(blocks.map((b) => JSON.parse(b)["@type"])).toContain("Organization");
    for (const path of ["about", "privacy", "terms"]) {
      const response = await page.goto(`/en/${path}`);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    }
    const alt = await page.goto("/ar/privacy");
    expect(alt?.status()).toBe(200);
  });

  test("سياسة الخصوصية والشروط تعرضان المسؤول والتواصل وتاريخ التحديث، ولا تحتويان نص المسودة", async ({
    page,
  }) => {
    for (const locale of ["ar", "en"]) {
      await page.goto(`/${locale}/privacy`);
      const privacy = page.locator("article");
      await expect(privacy).toContainText("privacy@nasaqmarket.com");
      await expect(privacy).toContainText("2026");
      await expect(privacy.locator("ul li").first()).toBeVisible();
      await expect(privacy).not.toContainText(/يُراجَع قبل|reviewed before/);

      await page.goto(`/${locale}/terms`);
      const terms = page.locator("article");
      await expect(terms).toContainText("hello@nasaqmarket.com");
      await expect(terms).not.toContainText(/يُراجَع قبل|reviewed before/);
    }
  });
});

test.describe("إدارة المحتوى التعليمي والـ SEO", () => {
  test("مقال بمحتوى فيه script: المعاينة لا تنفّذه، والمسودة خارج sitemap ثم تظهر بعد النشر", async ({
    page,
    context,
    request,
  }) => {
    const slug = `e2e-article-${Date.now()}`;
    await loginAs(context, "ADMIN");
    await page.goto("/en/admin/articles/new");
    await page.getByLabel("URL slug").fill(slug);
    const ar = page.locator("#panel-ar");
    await ar.getByLabel("Title", { exact: true }).fill("مقال اختبار");
    await ar
      .getByLabel("Content (Markdown)")
      .fill("## عنوان\n\nنص <script>window.__xss = 1</script> وبعده نص.");
    await ar.getByRole("tab", { name: "Preview" }).click();
    await expect(ar.getByTestId("markdown-preview")).toContainText("نص");
    await expect(
      ar.getByTestId("markdown-preview").locator("script"),
    ).toHaveCount(0);
    expect(
      await page.evaluate(
        () => (window as unknown as { __xss?: number }).__xss,
      ),
    ).toBeUndefined();

    await page.getByRole("button", { name: "Save", exact: true }).click();
    // بعد الإنشاء ننتقل لصفحة التعديل
    await expect(
      page.getByRole("heading", { name: "Edit: مقال اختبار" }),
    ).toBeVisible();

    // مسودة: 404 للعامة وخارج الـ sitemap
    expect((await request.get(`/en/learn/articles/${slug}`)).status()).toBe(
      404,
    );
    expect(await (await request.get("/sitemap.xml")).text()).not.toContain(
      slug,
    );

    await page.getByLabel("Status").selectOption("PUBLISHED");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("status")).toHaveText("Saved.");

    const published = await request.get(`/ar/learn/articles/${slug}`);
    expect(published.status()).toBe(200);
    const html = await published.text();
    // يُعرض كنص مُهرَّب لا كعنصر script
    expect(html).not.toContain("<script>window.__xss");

    const sitemap = await (await request.get("/sitemap.xml")).text();
    expect(sitemap).toContain(`/ar/learn/articles/${slug}`);
    expect(sitemap).toContain(`/en/learn/articles/${slug}`);
  });

  test("غير المدير لا يدخل إدارة الدروس والمقالات", async ({
    page,
    context,
  }) => {
    await loginAs(context, "USER");
    for (const path of ["tutorials", "articles", "articles/new"]) {
      const response = await page.goto(`/en/admin/${path}`);
      expect(response?.status()).toBe(404);
    }
  });

  test("robots تستثني الإدارة والحساب", async ({ request }) => {
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Disallow: /admin");
    expect(robots).toContain("Disallow: /account");
  });
});
