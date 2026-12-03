import { describe, expect, it } from "vitest";
import {
  COOKIE_POLICY_VERSION,
  readAnalyticsConsent,
  readConsentChoice,
  serializeConsentCookie,
} from "./consent-cookie";

const cookie = (value: unknown) =>
  `a=1; consent=${encodeURIComponent(JSON.stringify(value))}; b=2`;
const v = COOKIE_POLICY_VERSION;

describe("readAnalyticsConsent", () => {
  it("يقرأ القبول والرفض", () => {
    expect(readAnalyticsConsent(cookie({ v, analytics: true }))).toBe(true);
    expect(readAnalyticsConsent(cookie({ v, analytics: false }))).toBe(false);
  });
  it("غياب الكوكي أو فساده يعني لا موافقة", () => {
    expect(readAnalyticsConsent("")).toBe(false);
    expect(readAnalyticsConsent("a=1")).toBe(false);
    expect(readAnalyticsConsent("consent=%7Bbad")).toBe(false);
    expect(readAnalyticsConsent(cookie("yes"))).toBe(false);
    expect(readAnalyticsConsent(cookie(null))).toBe(false);
  });
  it("إصدار سياسة قديم أو مفقود لا يُعدّ موافقة", () => {
    expect(readAnalyticsConsent(cookie({ analytics: true }))).toBe(false);
    expect(readAnalyticsConsent(cookie({ v: v + 1, analytics: true }))).toBe(
      false,
    );
  });
  it("قيمة غير منطقية ليست موافقة", () => {
    expect(readAnalyticsConsent(cookie({ v, analytics: "true" }))).toBe(false);
  });
});

describe("readConsentChoice / serialize", () => {
  it("لا قرار = null", () => expect(readConsentChoice("")).toBeNull());
  it("يعيد قراءة ما كُتب", () => {
    for (const analytics of [true, false]) {
      const header = serializeConsentCookie({ analytics }).split(";")[0] ?? "";
      expect(readConsentChoice(header)).toEqual({ analytics });
    }
  });
  it("مدة الكوكي 12 شهراً ومساره الجذر", () => {
    const s = serializeConsentCookie({ analytics: true });
    expect(s).toContain("Max-Age=31536000");
    expect(s).toContain("Path=/");
  });
});
