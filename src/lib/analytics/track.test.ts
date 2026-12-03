import { afterEach, describe, expect, it, vi } from "vitest";
import type { PostHog } from "posthog-js";
import {
  clearAnalyticsQueue,
  sanitizeProps,
  setAnalyticsClient,
  track,
} from "./track";

afterEach(() => {
  setAnalyticsClient(null);
  clearAnalyticsQueue();
  vi.unstubAllGlobals();
});

const withConsent = (analytics: boolean) =>
  vi.stubGlobal("document", {
    cookie: `consent=${encodeURIComponent(JSON.stringify({ v: 1, analytics }))}`,
  });

describe("sanitizeProps", () => {
  it("يزيل البريد والهاتف والاسم مهما كان ترتيب الأحرف", () => {
    expect(
      sanitizeProps({
        product_id: "p1",
        email: "a@b.c",
        Phone: "+962",
        NAME: "x",
        index: 2,
      }),
    ).toEqual({ product_id: "p1", index: 2 });
  });
  it("يقصّ نص البحث ويحذف undefined", () => {
    const out = sanitizeProps({ query: "ا".repeat(200), plan_id: undefined });
    expect((out.query as string).length).toBe(80);
    expect("plan_id" in out).toBe(false);
  });
});

describe("track", () => {
  it("لا يفعل شيئاً بلا عميل (قبل الموافقة)", () => {
    expect(() => track("offer_viewed", { offer_id: "o1" })).not.toThrow();
  });
  it("يرسل الحدث بعد ربط العميل وبخصائص منقّاة", () => {
    const capture = vi.fn();
    setAnalyticsClient({ capture } as unknown as PostHog);
    track("login_completed", { provider: "google" });
    expect(capture).toHaveBeenCalledWith("login_completed", {
      provider: "google",
    });
  });
  it("بعد فصل العميل لا يُرسل شيء", () => {
    const capture = vi.fn();
    setAnalyticsClient({ capture } as unknown as PostHog);
    setAnalyticsClient(null);
    track("offer_viewed", { offer_id: "o1" });
    expect(capture).not.toHaveBeenCalled();
  });
  it("بلا عميل وبموافقة: يُحتفظ بالحدث ويُرسل عند الربط", () => {
    withConsent(true);
    track("offer_viewed", { offer_id: "o1" });
    const capture = vi.fn();
    setAnalyticsClient({ capture } as unknown as PostHog);
    expect(capture).toHaveBeenCalledWith("offer_viewed", { offer_id: "o1" });
  });
  it("بلا عميل وبلا موافقة: يُهمَل الحدث نهائياً", () => {
    withConsent(false);
    track("offer_viewed", { offer_id: "o1" });
    withConsent(true);
    const capture = vi.fn();
    setAnalyticsClient({ capture } as unknown as PostHog);
    expect(capture).not.toHaveBeenCalled();
  });
});
