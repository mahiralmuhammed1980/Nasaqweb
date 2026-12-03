"use client";

import { useEffect } from "react";
import { useRouter } from "@/i18n/navigation";

/** بعد أول تسجيل دخول يضع الخادم كوكي قصير العمر؛ نحوّل صاحبه مرة واحدة إلى شاشة الترحيب. */
export function WelcomeRedirect() {
  const router = useRouter();
  useEffect(() => {
    if (!/(?:^|;\s*)welcome_pending=1/.test(document.cookie)) return;
    document.cookie = "welcome_pending=; Path=/; Max-Age=0; SameSite=Lax";
    router.replace("/welcome");
  }, [router]);
  return null;
}
