import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  // الاختبارات تتشارك قاعدة بيانات واحدة (seed + منتجات يُنشئها اختبار المدير)، فتعمل بالتسلسل.
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3000",
    trace: "off",
    // شريط الكوكيز يغطي أسفل الصفحة؛ الاختبارات تبدأ برفض التحليل (قرار محفوظ) إلا اختبارات الموافقة نفسها
    storageState: {
      cookies: [
        {
          name: "consent",
          value: encodeURIComponent(JSON.stringify({ v: 1, analytics: false })),
          domain: "localhost",
          path: "/",
          expires: -1,
          httpOnly: false,
          secure: false,
          sameSite: "Lax",
        },
      ],
      origins: [],
    },
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        launchOptions: process.env.PW_CHROMIUM_PATH
          ? { executablePath: process.env.PW_CHROMIUM_PATH }
          : {},
      },
    },
  ],
  webServer: {
    command: process.env.CI ? "pnpm start" : "pnpm dev",
    url: "http://localhost:3000/ar",
    reuseExistingServer: !process.env.CI,
    // بريد محاكى (لا إرسال حقيقي) وبريد استقبال إشعارات ثابت للاختبارات
    env: { EMAIL_TRANSPORT: "mock", ADMIN_EMAIL: "admin-notify@example.test" },
    timeout: 120_000,
  },
});
