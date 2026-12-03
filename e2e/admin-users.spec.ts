import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { cleanupUsers, loginAs, pool } from "./helpers";

const created: string[] = [];
test.afterEach(async () => {
  await cleanupUsers();
  if (created.length) {
    await pool.query('DELETE FROM "OrderRequest" WHERE id = ANY($1)', [
      created,
    ]);
    created.length = 0;
  }
});

async function addConsent(
  email: string,
  channel: "EMAIL" | "WHATSAPP",
  granted: boolean,
  verified: boolean,
  at: string,
  phone: string | null = null,
) {
  await pool.query(
    `INSERT INTO "ConsentRecord" (id, email, phone, channel, granted, verified, source, "policyVersion", "consentText", "createdAt")
     VALUES ($1, $2, $3, $4::"ConsentChannel", $5, $6, 'ORDER_FORM', 1, 't', $7::timestamp)`,
    [randomUUID(), email, phone, channel, granted, verified, at],
  );
}

test.describe("إدارة: المستخدمون والتصدير والسجل والإحصاء", () => {
  test("المستخدم العادي والزائر يريان 404 للصفحات والتصدير", async ({
    page,
    context,
    request,
  }) => {
    expect(
      (await request.get("/en/admin/users/export?channel=EMAIL")).status(),
    ).toBe(404);
    expect((await page.goto("/en/admin/users"))?.status()).toBe(404);
    await loginAs(context, "USER");
    expect((await page.goto("/en/admin/audit"))?.status()).toBe(404);
    const res = await context.request.get(
      "/en/admin/users/export?channel=EMAIL",
    );
    expect(res.status()).toBe(404);
  });

  test("التصدير: الموافقون الحاليون فقط، ويُسجَّل في AuditLog", async ({
    context,
  }) => {
    const admin = await loginAs(context, "ADMIN");
    const tag = randomUUID().slice(0, 8);
    const active = `active-${tag}@example.test`;
    const withdrawn = `withdrawn-${tag}@example.test`;
    const pending = `pending-${tag}@example.test`;
    const returned = `returned-${tag}@example.test`;
    await addConsent(active, "EMAIL", true, true, "2026-01-01");
    await addConsent(withdrawn, "EMAIL", true, true, "2026-01-01");
    await addConsent(withdrawn, "EMAIL", false, false, "2026-01-02");
    await addConsent(pending, "EMAIL", true, false, "2026-01-01");
    await addConsent(returned, "EMAIL", true, true, "2026-01-01");
    await addConsent(returned, "EMAIL", false, false, "2026-01-02");
    await addConsent(returned, "EMAIL", true, true, "2026-01-03");
    await addConsent(
      `wa-${tag}@example.test`,
      "WHATSAPP",
      true,
      true,
      "2026-01-01",
      `+9627${tag.replace(/\D/g, "0").padEnd(8, "0").slice(0, 8)}`,
    );

    const res = await context.request.get(
      "/en/admin/users/export?channel=EMAIL",
    );
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("text/csv");
    const csv = await res.text();
    expect(csv).toContain(active);
    expect(csv).toContain(returned);
    expect(csv).not.toContain(withdrawn);
    expect(csv).not.toContain(pending);
    expect(csv).not.toContain(`wa-${tag}`);

    const bad = await context.request.get(
      "/en/admin/users/export?channel=NOPE",
    );
    expect(bad.status()).toBe(400);

    const { rows } = await pool.query(
      `SELECT action, entity, "entityId", diff FROM "AuditLog" WHERE "adminId" = $1 AND action = 'EXPORT_CONSENT'`,
      [admin.id],
    );
    expect(rows).toHaveLength(1);
    expect(rows[0].entityId).toBe("EMAIL");
    expect(typeof rows[0].diff.count).toBe("number");
    expect(JSON.stringify(rows[0])).not.toContain("@example.test");
    await pool.query('DELETE FROM "AuditLog" WHERE "adminId" = $1', [admin.id]);
  });

  test("قائمة المستخدمين: فلتر الموافقة يعمل ويظهر في سجل العمليات", async ({
    page,
    context,
  }) => {
    const user = await loginAs(context, "USER");
    // loginAs الثانية تستبدل الكوكي: نعيد المدير
    await context.clearCookies();
    await loginAs(context, "ADMIN");
    await addConsent(user.email, "EMAIL", true, true, "2026-01-01");

    await page.goto("/en/admin/users");
    await page.getByLabel("Channel").selectOption("EMAIL");
    await page.getByLabel("Consent status").selectOption("ACTIVE");
    await page.getByRole("button", { name: "Filter" }).click();
    await expect(page.getByTestId("users-table")).toContainText(user.email);

    await page.getByLabel("Consent status").selectOption("REVOKED");
    await page.getByRole("button", { name: "Filter" }).click();
    await expect(page.getByText(user.email)).toHaveCount(0);

    await page.goto(`/en/admin/users/${user.id}`);
    await expect(page.getByText("Marketing consent")).toBeVisible();
  });

  test("أفعال الإدارة تُسجَّل في AuditLog وتظهر في صفحة السجل", async ({
    page,
    context,
  }) => {
    const admin = await loginAs(context, "ADMIN");
    await page.goto("/en/admin/settings");
    await page.getByRole("button", { name: /save/i }).first().click();
    await page.waitForTimeout(1500);
    await page.goto("/en/admin/audit");
    await expect(
      page.getByRole("heading", { name: "Activity log" }),
    ).toBeVisible();
    const { rows } = await pool.query(
      `SELECT action, entity FROM "AuditLog" WHERE "adminId" = $1`,
      [admin.id],
    );
    expect(rows.length).toBeGreaterThan(0);
    await pool.query('DELETE FROM "AuditLog" WHERE "adminId" = $1', [admin.id]);
  });

  test("لوحة الإحصاء تعمل بلا مفاتيح PostHog وتُظهر أرقام الطلبات", async ({
    page,
    context,
  }) => {
    await loginAs(context, "ADMIN");
    await page.goto("/en/admin");
    await expect(page.getByTestId("order-stats")).toBeVisible();
    await expect(
      page.getByText(/PostHog isn't connected|Visitor behavior/).first(),
    ).toBeVisible();
  });
});
