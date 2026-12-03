import { describe, expect, it } from "vitest";
import { buildCsp, posthogAssetsOrigin } from "./csp";

const base = { demoOrigins: [] as string[] };
const directive = (csp: string, name: string) =>
  csp.split("; ").find((d) => d.startsWith(`${name} `)) ?? "";

describe("buildCsp", () => {
  it("يمنع التضمين والكائنات ويقيّد الأساس", () => {
    const csp = buildCsp(base);
    expect(directive(csp, "frame-ancestors")).toBe("frame-ancestors 'none'");
    expect(directive(csp, "object-src")).toBe("object-src 'none'");
    expect(directive(csp, "default-src")).toBe("default-src 'self'");
    expect(csp).toContain("upgrade-insecure-requests");
  });
  it("frame-src: YouTube وBunny وTurnstile ونطاقات demoUrl https فقط", () => {
    const csp = buildCsp({
      demoOrigins: [
        "https://demo.example.com",
        "http://insecure.example.com",
        "javascript:alert(1)",
        "not a url",
      ],
    });
    const frames = directive(csp, "frame-src");
    expect(frames).toContain("https://www.youtube-nocookie.com");
    expect(frames).toContain("https://iframe.mediadelivery.net");
    expect(frames).toContain("https://demo.example.com");
    expect(frames).not.toContain("insecure.example.com");
    expect(frames).not.toContain("javascript");
  });
  it("PostHog يُسمح به فقط حين يُضبط، مع مضيف أصوله", () => {
    expect(buildCsp(base)).not.toContain("posthog");
    const csp = buildCsp({
      ...base,
      posthogHost: "https://eu.i.posthog.com",
    });
    expect(directive(csp, "script-src")).toContain(
      "https://eu-assets.i.posthog.com",
    );
    expect(directive(csp, "connect-src")).toContain("https://eu.i.posthog.com");
  });
  it("unsafe-eval في التطوير فقط", () => {
    expect(directive(buildCsp(base), "script-src")).not.toContain(
      "unsafe-eval",
    );
    expect(directive(buildCsp({ ...base, dev: true }), "script-src")).toContain(
      "unsafe-eval",
    );
  });
  it("posthogAssetsOrigin", () => {
    expect(posthogAssetsOrigin("https://us.i.posthog.com")).toBe(
      "https://us-assets.i.posthog.com",
    );
    expect(posthogAssetsOrigin("https://ph.example.com")).toBeNull();
    expect(posthogAssetsOrigin(null)).toBeNull();
  });
});
