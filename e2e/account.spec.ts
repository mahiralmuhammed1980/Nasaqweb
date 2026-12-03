import { expect, test } from "@playwright/test";
import { cleanupUsers, loginAs, pool } from "./helpers";

test.afterEach(cleanupUsers);

async function onboarded(userId: string) {
  await pool.query('UPDATE "User" SET "onboardedAt" = now() WHERE id = $1', [
    userId,
  ]);
}

test.describe("حساب المستخدم", () => {
  test("غير المسجّل يُحوَّل إلى الدخول", async ({ page }) => {
    await page.goto("/en/account");
    await expect(page).toHaveURL(/\/en\/login/);
  });

  test("أول دخول: شاشة الترحيب بخانات غير محددة مسبقاً، وحفظ الموافقة يضيف سجلاً", async ({
    page,
    context,
  }) => {
    const user = await loginAs(context, "USER");
    await page.goto("/en/account");
    await expect(page).toHaveURL(/\/en\/welcome/);
    const boxes = page.getByRole("checkbox");
    await expect(boxes.first()).not.toBeChecked();
    await expect(boxes.nth(1)).not.toBeChecked();
    await page.getByLabel("Name").fill("Welcome Tester");
    await boxes.first().check();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page).toHaveURL(/\/en\/account/);
    const { rows } = await pool.query(
      'SELECT channel, granted, source FROM "ConsentRecord" WHERE "userId" = $1',
      [user.id],
    );
    expect(rows).toEqual([
      { channel: "EMAIL", granted: true, source: "ONBOARDING" },
    ]);
  });

  test("التخطي لا ينشئ أي موافقة", async ({ page, context }) => {
    const user = await loginAs(context, "USER");
    await page.goto("/en/welcome");
    await page.getByRole("button", { name: "Skip for now" }).click();
    await expect(page).toHaveURL(/\/en\/account/);
    const { rows } = await pool.query(
      'SELECT count(*)::int AS n FROM "ConsentRecord" WHERE "userId" = $1',
      [user.id],
    );
    expect(rows[0].n).toBe(0);
  });

  test("الملف الشخصي يُحفظ والتحقق يرفض هاتفاً خاطئاً", async ({
    page,
    context,
  }) => {
    const user = await loginAs(context, "USER");
    await onboarded(user.id);
    await page.goto("/en/account");
    await page.getByLabel("Phone number").fill("123");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText(/country code/i).first()).toBeVisible();
    await page.getByLabel("Name").fill("New Name");
    await page.getByLabel("Phone number").fill("+962791234567");
    await page.getByLabel("Company").fill("Acme");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByTestId("profile-saved")).toBeVisible();
    const { rows } = await pool.query(
      'SELECT name, phone, company FROM "User" WHERE id = $1',
      [user.id],
    );
    expect(rows[0]).toEqual({
      name: "New Name",
      phone: "+962791234567",
      company: "Acme",
    });
  });

  test("مفاتيح التواصل: كل تبديل سجل جديد ولا تعديل للقديم", async ({
    page,
    context,
  }) => {
    const user = await loginAs(context, "USER");
    await onboarded(user.id);
    await pool.query('UPDATE "User" SET phone = $2 WHERE id = $1', [
      user.id,
      "+962791234567",
    ]);
    await page.goto("/en/account");
    const sw = page.getByRole("switch", { name: "WhatsApp" });
    await sw.click();
    await expect(page.getByTestId("consent-status-WHATSAPP")).toHaveText(
      "Waiting for confirmation",
    );
    await sw.click();
    await expect(page.getByTestId("consent-status-WHATSAPP")).toHaveText("Off");
    const { rows } = await pool.query(
      'SELECT granted, verified, source FROM "ConsentRecord" WHERE "userId" = $1 AND channel = \'WHATSAPP\' ORDER BY "createdAt"',
      [user.id],
    );
    expect(rows).toEqual([
      { granted: true, verified: false, source: "ACCOUNT" },
      { granted: false, verified: false, source: "ACCOUNT" },
    ]);
  });

  test("واتساب بلا هاتف يُرفض برسالة", async ({ page, context }) => {
    const user = await loginAs(context, "USER");
    await onboarded(user.id);
    await page.goto("/en/account");
    await page.getByRole("switch", { name: "WhatsApp" }).click();
    await expect(page.getByText("Add your phone number")).toBeVisible();
  });

  test("حذف الحساب: يمسح المستخدم ويجعل الطلبات مجهولة ويضيف سجلات سحب", async ({
    page,
    context,
  }) => {
    const user = await loginAs(context, "USER");
    await onboarded(user.id);
    await pool.query('UPDATE "User" SET phone = $2 WHERE id = $1', [
      user.id,
      "+962791230000",
    ]);
    await pool.query(
      `INSERT INTO "OrderRequest" (id, "userId", name, phone, email, "phoneHasWhatsapp", "preferredChannel", status, locale, "ipHash", "updatedAt")
       VALUES ($1, $2, 'Real Name', '+962791230000', $3, true, 'EMAIL', 'NEW', 'en', 'h', now())`,
      [`ord_${user.id}`, user.id, user.email],
    );
    await page.goto("/en/account");
    await expect(page.getByTestId("my-orders")).toBeVisible();
    await page.getByRole("button", { name: "Delete my account" }).click();
    await page.getByRole("button", { name: "Yes, delete my account" }).click();
    await page.waitForURL(/\/en\/?$/);

    const u = await pool.query('SELECT 1 FROM "User" WHERE id = $1', [user.id]);
    expect(u.rowCount).toBe(0);
    const o = await pool.query(
      'SELECT name, phone, email, "userId" FROM "OrderRequest" WHERE id = $1',
      [`ord_${user.id}`],
    );
    expect(o.rows[0]).toEqual({
      name: "—",
      phone: "",
      email: null,
      userId: null,
    });
    const c = await pool.query(
      `SELECT channel, granted, source FROM "ConsentRecord" WHERE email = $1 AND source = 'ACCOUNT_DELETION'`,
      [user.email],
    );
    expect(c.rows.map((r) => r.channel).sort()).toEqual([
      "EMAIL",
      "SMS",
      "WHATSAPP",
    ]);
    expect(c.rows.every((r) => r.granted === false)).toBe(true);
    await pool.query('DELETE FROM "OrderRequest" WHERE id = $1', [
      `ord_${user.id}`,
    ]);
  });

  test("المدير لا يرى حذف الحساب", async ({ page, context }) => {
    const user = await loginAs(context, "ADMIN");
    await onboarded(user.id);
    await page.goto("/en/account");
    await expect(
      page.getByRole("button", { name: "Delete my account" }),
    ).toHaveCount(0);
  });
});
