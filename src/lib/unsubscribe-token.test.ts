import { describe, expect, it } from "vitest";
import {
  CONFIRM_TTL_MS,
  createConfirmToken,
  createUnsubscribeToken,
  verifyConfirmToken,
  verifyUnsubscribeToken,
} from "./unsubscribe-token";

const secret = "test-secret";

describe("unsubscribe token", () => {
  it("ذهاباً وإياباً مع تطبيع البريد", () => {
    const token = createUnsubscribeToken(
      { email: " A@B.com ", channel: "EMAIL" },
      secret,
    );
    expect(verifyUnsubscribeToken(token, secret)).toEqual({
      email: "a@b.com",
      channel: "EMAIL",
    });
  });
  it("يرفض التلاعب بالحمولة أو التوقيع", () => {
    const token = createUnsubscribeToken({ email: "a@b.com" }, secret);
    const [payload, sig] = token.split(".");
    const forged = Buffer.from(
      JSON.stringify({ email: "victim@x.com" }),
    ).toString("base64url");
    expect(verifyUnsubscribeToken(`${forged}.${sig}`, secret)).toBeNull();
    expect(verifyUnsubscribeToken(`${payload}.${sig}x`, secret)).toBeNull();
    expect(verifyUnsubscribeToken(`${payload}.`, secret)).toBeNull();
    expect(verifyUnsubscribeToken(`${token}.extra`, secret)).toBeNull();
  });
  it("يرفض توقيع سرّ آخر وقيماً عشوائية", () => {
    const token = createUnsubscribeToken({ phone: "+962791234567" }, secret);
    expect(verifyUnsubscribeToken(token, "other-secret")).toBeNull();
    for (const bad of ["", "abc", "a.b", "....", "💥"])
      expect(verifyUnsubscribeToken(bad, secret)).toBeNull();
  });
  it("يشترط وجود هوية", () => {
    const token = createUnsubscribeToken({}, secret);
    expect(verifyUnsubscribeToken(token, secret)).toBeNull();
  });
});

describe("رمز تأكيد الموافقة", () => {
  const secret = "test-secret-for-confirm";
  it("يُنشأ ويُتحقَّق منه، ويطبّع البريد", () => {
    const token = createConfirmToken(" A@B.Test ", secret);
    expect(verifyConfirmToken(token, secret)).toEqual({ email: "a@b.test" });
  });
  it("ينتهي بعد 30 يوماً", () => {
    const now = 1_000_000;
    const token = createConfirmToken("a@b.test", secret, now);
    expect(
      verifyConfirmToken(token, secret, now + CONFIRM_TTL_MS - 1),
    ).not.toBeNull();
    expect(
      verifyConfirmToken(token, secret, now + CONFIRM_TTL_MS + 1),
    ).toBeNull();
  });
  it("يرفض العبث وسراً مختلفاً", () => {
    const token = createConfirmToken("a@b.test", secret);
    const [payload, sig] = token.split(".");
    const forged = Buffer.from(
      JSON.stringify({ email: "x@y.test", exp: Date.now() + 1e9 }),
    ).toString("base64url");
    expect(verifyConfirmToken(`${forged}.${sig}`, secret)).toBeNull();
    expect(verifyConfirmToken(`${payload}.${sig}x`, secret)).toBeNull();
    expect(verifyConfirmToken(token, "other-secret")).toBeNull();
    expect(verifyConfirmToken("garbage", secret)).toBeNull();
  });
  it("رمز الإلغاء لا يصلح للتأكيد والعكس", () => {
    const unsub = createUnsubscribeToken({ email: "a@b.test" }, secret);
    expect(verifyConfirmToken(unsub, secret)).toBeNull();
    const confirm = createConfirmToken("a@b.test", secret);
    expect(verifyUnsubscribeToken(confirm, secret)).toBeNull();
  });
});
