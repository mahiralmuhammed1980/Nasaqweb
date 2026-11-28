import { describe, expect, it } from "vitest";
import { adminDateFormatter } from "./format-datetime";

describe("adminDateFormatter", () => {
  const date = new Date("2026-11-28T13:26:00Z");
  it("أرقام لاتينية وتوقيت UTC بنظام 24 ساعة في العربية", () => {
    const text = adminDateFormatter("ar").format(date);
    expect(text).toMatch(/2026/);
    expect(text).toMatch(/13:26/);
    expect(text).not.toMatch(/[٠-٩]/); // لا أرقام هندية
    expect(text).not.toMatch(/[صم]\s*$/); // لا «ص/م»
  });
  it("الإنجليزية بنفس الأرقام والتوقيت", () => {
    expect(adminDateFormatter("en").format(date)).toMatch(/13:26/);
  });
});
