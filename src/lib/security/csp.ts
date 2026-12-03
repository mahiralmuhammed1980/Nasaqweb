/**
 * سياسة أمان المحتوى (SPEC §13). تُبنى لكل طلب من مصادر معروفة فقط.
 *
 * ملاحظات تصميمية:
 * - `script-src` يحتاج 'unsafe-inline' لأن Next.js يحقن سكربتات التهيئة المضمَّنة، والـ nonce يُجبر كل الصفحات على
 *   الديناميكية فيضيع ISR. نعوّض بقصر المصادر الخارجية على قائمة بيضاء (Turnstile وPostHog) ومنع الإطارات والكائنات.
 * - `frame-src` يسمح فقط بـ YouTube وBunny وTurnstile ونطاقات `demoUrl` المسجّلة في المنتجات المنشورة.
 */

export type CspInput = {
  /** مضيفات (origin) المعاينة الحية المسجّلة لمنتجات منشورة */
  demoOrigins: readonly string[];
  posthogHost?: string;
  r2PublicUrl?: string;
  /** في التطوير فقط: React يحتاج eval */
  dev?: boolean;
};

function originOf(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.origin
      : null;
  } catch {
    return null;
  }
}

/** eu.i.posthog.com ← eu-assets.i.posthog.com (يُحمَّل منه مسجّل الجلسات). */
export function posthogAssetsOrigin(host: string | null): string | null {
  const match = host && /^https:\/\/([a-z0-9-]+)\.i\.posthog\.com$/.exec(host);
  return match ? `https://${match[1]}-assets.i.posthog.com` : null;
}

export function buildCsp(input: CspInput): string {
  const posthog = originOf(input.posthogHost);
  const posthogAssets = posthogAssetsOrigin(posthog);
  const r2 = originOf(input.r2PublicUrl);
  const demos = input.demoOrigins.flatMap((o) => {
    const origin = originOf(o);
    return origin?.startsWith("https:") ? [origin] : [];
  });

  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      ...(input.dev ? ["'unsafe-eval'"] : []),
      "https://challenges.cloudflare.com",
      ...[posthog, posthogAssets].flatMap((o) => (o ? [o] : [])),
    ],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": [
      "'self'",
      "data:",
      "blob:",
      "https://i.ytimg.com",
      ...(r2 ? [r2] : []),
    ],
    "font-src": ["'self'", "data:"],
    "connect-src": [
      "'self'",
      // رفع الصور بروابط موقّعة مباشرة إلى R2
      "https://*.r2.cloudflarestorage.com",
      ...(r2 ? [r2] : []),
      "https://challenges.cloudflare.com",
      ...[posthog, posthogAssets].flatMap((o) => (o ? [o] : [])),
    ],
    "frame-src": [
      "'self'",
      "https://www.youtube-nocookie.com",
      "https://iframe.mediadelivery.net",
      "https://challenges.cloudflare.com",
      ...demos,
    ],
    "worker-src": ["'self'", "blob:"],
    "media-src": ["'self'", ...(r2 ? [r2] : [])],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  return (
    Object.entries(directives)
      .map(([name, values]) => `${name} ${[...new Set(values)].join(" ")}`)
      .join("; ") + (input.dev ? "" : "; upgrade-insecure-requests")
  );
}
