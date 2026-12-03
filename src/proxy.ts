import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "@/i18n/routing";
import { buildCsp } from "@/lib/security/csp";
import { getDemoOrigins } from "@/lib/security/demo-origins";

const intlMiddleware = createMiddleware(routing);

const SESSION_COOKIES = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
];
const PROTECTED = /^\/(ar|en)\/(account|admin)(\/|$)/;

/**
 * فحص تفاؤلي سريع. التحقق الحقيقي من الجلسة والدور يتم دائماً في الخادم
 * (requireAdminPage في كل صفحة إدارية و requireAdmin في الأفعال).
 * - /account بلا كوكي جلسة ← إلى /login ثم العودة.
 * - /admin بلا كوكي جلسة ← 404 (نعيد كتابة الطلب إلى مسار غير موجود فتظهر صفحة 404 المخصّصة)،
 *   كي لا نكشف وجود لوحة التحكم.
 */
function route(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const match = PROTECTED.exec(pathname);
  if (match) {
    const hasSession = SESSION_COOKIES.some((name) =>
      request.cookies.has(name),
    );
    if (!hasSession && match[2] === "admin") {
      const url = request.nextUrl.clone();
      url.pathname = `/${match[1]}/404`;
      url.search = "";
      return NextResponse.rewrite(url, { status: 404 });
    }
    if (!hasSession) {
      const url = request.nextUrl.clone();
      url.pathname = `/${match[1]}/login`;
      url.search = `?callbackUrl=${encodeURIComponent(pathname + search)}`;
      return NextResponse.redirect(url);
    }
  }
  return intlMiddleware(request);
}

export const config = {
  // كل المسارات عدا api والملفات الثابتة
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};

/** يضيف CSP لكل صفحة (SPEC §13): frame-src يشمل نطاقات demoUrl المنشورة فقط. */
export default async function proxy(request: NextRequest) {
  const response = route(request);
  response.headers.set(
    "Content-Security-Policy",
    buildCsp({
      demoOrigins: await getDemoOrigins(),
      posthogHost: process.env.NEXT_PUBLIC_POSTHOG_HOST,
      r2PublicUrl: process.env.NEXT_PUBLIC_R2_PUBLIC_URL,
      dev: process.env.NODE_ENV !== "production",
    }),
  );
  return response;
}
