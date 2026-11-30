import { notFound } from "next/navigation";
import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getCurrentUser, type SessionUser } from "./guards";

/** للصفحات المحمية: الزائر يُحوَّل إلى /login ثم يعود بعد الدخول. */
export async function requireUserPage(
  locale: Locale,
  returnPath: string,
): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect({
      href: {
        pathname: "/login",
        query: { callbackUrl: `/${locale}${returnPath}` },
      },
      locale,
    });
  }
  return user as SessionUser;
}

/**
 * لصفحات /admin: كل من ليس مديراً (زائراً مجهولاً أو مستخدماً عادياً) يرى 404 موحّدة،
 * فلا تكشف الصفحة وجود لوحة التحكم ولا تحوّل أحداً إلى صفحة الدخول.
 */
export async function requireAdminPage(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") notFound();
  return user;
}
