import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

function r2Pattern() {
  const raw = process.env.NEXT_PUBLIC_R2_PUBLIC_URL;
  if (!raw) return [];
  try {
    const url = new URL(raw);
    return [
      {
        protocol: url.protocol.replace(":", "") as "http" | "https",
        hostname: url.hostname,
      },
    ];
  } catch {
    return [];
  }
}

/**
 * ترويسات الأمان الثابتة. سياسة CSP تُضاف لكل صفحة من src/proxy.ts (تحتاج نطاقات demoUrl من القاعدة).
 * - منع تضمين الموقع في iframe (clickjacking) عبر X-Frame-Options (وframe-ancestors في CSP).
 * - Referrer-Policy كي لا تتسرب مسارات حساسة في ترويسة Referer.
 */
const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value:
      "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: SECURITY_HEADERS },
      {
        // روابط إلغاء الاشتراك وتأكيد الموافقة تحمل هوية الزبون في المسار: لا يُرسَل أبداً في Referer
        source: "/:locale(ar|en)/:page(unsubscribe|confirm-consent)/:token",
        headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
      },
    ];
  },
  images: {
    remotePatterns: [
      ...r2Pattern(),
      { protocol: "https", hostname: "i.ytimg.com" },
    ],
  },
};

export default withNextIntl(nextConfig);
