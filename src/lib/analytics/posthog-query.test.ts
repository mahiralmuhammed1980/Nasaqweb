import { afterEach, describe, expect, it, vi } from "vitest";
import {
  conversionRate,
  fetchProductAnalytics,
  parseProductRows,
  posthogApiHost,
} from "./posthog-query";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("posthog-query", () => {
  it("يحوّل مضيف الإدخال إلى مضيف الواجهة", () => {
    expect(posthogApiHost("https://eu.i.posthog.com")).toBe(
      "https://eu.posthog.com",
    );
    expect(posthogApiHost("https://us.i.posthog.com/")).toBe(
      "https://us.posthog.com",
    );
    expect(posthogApiHost("https://ph.example.com")).toBe(
      "https://ph.example.com",
    );
  });
  it("يحلّل الصفوف ويتجاهل المعطوب", () => {
    expect(
      parseProductRows([
        ["p1", 10, 4, 2],
        ["", 1, 1, 1],
        "x",
        ["p2", "3", null, 0],
      ]),
    ).toEqual([
      { productId: "p1", views: 10, previews: 4, orders: 2 },
      { productId: "p2", views: 3, previews: 0, orders: 0 },
    ]);
    expect(parseProductRows(undefined)).toEqual([]);
  });
  it("نسبة التحويل", () => {
    expect(conversionRate({ views: 20, orders: 1 })).toBe(0.05);
    expect(conversionRate({ views: 0, orders: 3 })).toBe(0);
  });
  it("بلا مفاتيح: unconfigured ولا طلب شبكة", async () => {
    vi.stubEnv("POSTHOG_PERSONAL_API_KEY", "");
    vi.stubEnv("POSTHOG_PROJECT_ID", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect(await fetchProductAnalytics()).toEqual({ status: "unconfigured" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("بمفاتيح: يستدعي Query API بمفتاح Bearer ويعيد الصفوف، وفشل الشبكة error", async () => {
    vi.stubEnv("POSTHOG_PERSONAL_API_KEY", "phx_key");
    vi.stubEnv("POSTHOG_PROJECT_ID", "123");
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_HOST", "https://eu.i.posthog.com");
    const ok = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ results: [["p1", 5, 2, 1]] }), {
        status: 200,
      }),
    );
    vi.stubGlobal("fetch", ok);
    expect(await fetchProductAnalytics()).toEqual({
      status: "ok",
      rows: [{ productId: "p1", views: 5, previews: 2, orders: 1 }],
    });
    const [url, init] = ok.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://eu.posthog.com/api/projects/123/query/");
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "Bearer phx_key",
    );
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
    expect(await fetchProductAnalytics()).toEqual({ status: "error" });
  });
});
