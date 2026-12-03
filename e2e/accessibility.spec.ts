import { expect, test } from "@playwright/test";

const PAGES = [
  ["/ar", "ar", "rtl"],
  ["/en", "en", "ltr"],
  ["/ar/products", "ar", "rtl"],
  ["/en/products/desktop-accounting", "en", "ltr"],
  ["/en/products/restaurant-saas", "en", "ltr"],
  ["/en/offers", "en", "ltr"],
  ["/en/hardware", "en", "ltr"],
  ["/en/learn", "en", "ltr"],
  ["/en/learn/articles/choose-accounting-software", "en", "ltr"],
  ["/en/contact", "en", "ltr"],
  ["/en/login", "en", "ltr"],
] as const;

test.describe("إمكانية الوصول: فحوص دلالية أساسية", () => {
  for (const [path, lang, dir] of PAGES) {
    test(`${path}: لغة واتجاه، عنوان واحد، صور بنص بديل، عناصر بأسماء`, async ({
      page,
    }) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      await expect(page.locator("html")).toHaveAttribute("dir", dir);
      await expect(page.locator("main h1")).toHaveCount(1);
      await expect(page.locator("main")).toHaveCount(1);

      const problems = await page.evaluate(() => {
        const out: string[] = [];
        const name = (el: Element) =>
          (
            el.getAttribute("aria-label") ||
            el.getAttribute("aria-labelledby") ||
            el.getAttribute("title") ||
            (el as HTMLElement).innerText ||
            el.textContent ||
            ""
          ).trim();
        document.querySelectorAll("img").forEach((img) => {
          if (!img.hasAttribute("alt")) out.push(`img بلا alt: ${img.src}`);
        });
        document.querySelectorAll("button, a[href]").forEach((el) => {
          if (!name(el) && !el.querySelector("img[alt]:not([alt=''])"))
            out.push(`${el.tagName} بلا اسم: ${el.outerHTML.slice(0, 80)}`);
        });
        document
          .querySelectorAll("input:not([type=hidden]), select, textarea")
          .forEach((el) => {
            const id = el.getAttribute("id");
            const labelled =
              el.getAttribute("aria-label") ||
              el.getAttribute("aria-labelledby") ||
              (id &&
                document.querySelector(`label[for="${CSS.escape(id)}"]`)) ||
              el.closest("label");
            if (!labelled)
              out.push(`حقل بلا تسمية: ${el.outerHTML.slice(0, 80)}`);
          });
        return out;
      });
      expect(problems).toEqual([]);
    });
  }

  test("التنقل بلوحة المفاتيح: أول Tab يصل إلى رابط تخطٍّ أو عنصر قابل للتركيز ظاهر", async ({
    page,
  }) => {
    await page.goto("/en");
    await page.keyboard.press("Tab");
    const focused = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const r = el.getBoundingClientRect();
      return { tag: el.tagName, visible: r.width > 0 && r.height > 0 };
    });
    expect(focused?.visible).toBe(true);
  });
});
