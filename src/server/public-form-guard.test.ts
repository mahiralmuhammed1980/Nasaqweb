import { describe, expect, it } from "vitest";
import { guardIdentity } from "./public-form-guard";

describe("guardIdentity", () => {
  it("يسمح بثلاث محاولات لكل بريد ثم يرفض الرابعة (مهما اختلف حجم الأحرف)", async () => {
    const email = "Victim.Limit@Example.test";
    for (let i = 0; i < 3; i++)
      expect((await guardIdentity("t1", { email })).ok).toBe(true);
    const blocked = await guardIdentity("t1", {
      email: "victim.limit@example.test",
    });
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.error).toBe("RATE_LIMIT");
  });

  it("الحد لكل هاتف مستقل عن البريد، ويتجاهل تنسيق الرقم", async () => {
    for (let i = 0; i < 3; i++)
      expect(
        (await guardIdentity("t2", { phone: "+962 79 123 0001" })).ok,
      ).toBe(true);
    expect((await guardIdentity("t2", { phone: "962791230001" })).ok).toBe(
      false,
    );
    expect((await guardIdentity("t2", { phone: "+962791230002" })).ok).toBe(
      true,
    );
  });

  it("السلال منفصلة، ولا يرفض بلا بريد أو هاتف", async () => {
    for (let i = 0; i < 3; i++)
      await guardIdentity("t3a", { email: "a@b.test" });
    expect((await guardIdentity("t3b", { email: "a@b.test" })).ok).toBe(true);
    expect((await guardIdentity("t3c", {})).ok).toBe(true);
  });
});
