"use client";

import { useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import type { PostHog } from "posthog-js";
import { usePathname } from "@/i18n/navigation";
import { readAnalyticsConsent } from "@/lib/consent-cookie";
import { CONSENT_CHANGED_EVENT } from "@/lib/consent-events";
import { setAnalyticsClient, track } from "@/lib/analytics/track";

const LOGIN_COOKIE = "login_event";
const isAdminPath = (pathname: string) =>
  pathname === "/admin" || pathname.startsWith("/admin/");

function consumeLoginEvent(allowed: boolean) {
  const match = /(?:^|;\s*)login_event=([^;]*)/.exec(document.cookie);
  if (!match?.[1]) return;
  // الكوكي يُحذف دائماً؛ يُتتبَّع فقط بوجود موافقة
  document.cookie = `${LOGIN_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
  if (!allowed) return;
  const [provider, isNew] = decodeURIComponent(match[1]).split(":");
  if (!provider || !/^[a-z0-9-]{1,40}$/.test(provider)) return;
  if (isNew === "1") track("signup_completed", { provider });
  track("login_completed", { provider });
}

/**
 * يحمّل PostHog فقط بعد موافقة كوكيز التحليل (SPEC §9، قاعدة 2): قبلها لا استيراد ولا طلب شبكة.
 * السحب يوقف الالتقاط ويمسح الهوية. لا تتبّع في /admin. identify بالمعرّف الداخلي فقط.
 */
export function AnalyticsProvider() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const clientRef = useRef<PostHog | null>(null);
  const inAdminRef = useRef(isAdminPath(pathname));
  const identifiedRef = useRef<string | null>(null);
  const userIdRef = useRef<string | null>(null);

  useEffect(() => {
    inAdminRef.current = isAdminPath(pathname);
    const client = clientRef.current;
    if (!client) return;
    if (inAdminRef.current) client.stopSessionRecording();
    else client.startSessionRecording();
  }, [pathname]);

  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
    let cancelled = false;

    async function enable() {
      if (!key || clientRef.current) {
        clientRef.current?.opt_in_capturing();
        return;
      }
      const { default: posthog } = await import("posthog-js");
      if (cancelled || !readAnalyticsConsent(document.cookie)) return;
      posthog.init(key, {
        api_host:
          process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://eu.i.posthog.com",
        person_profiles: "identified_only",
        // اختبارات E2E فقط: متصفح CI «الأعمى» يُعدّ روبوتاً فتُسقط أحداثه (مفتاح غير مفعّل في الإنتاج)
        opt_out_useragent_filter: process.env.NEXT_PUBLIC_POSTHOG_E2E === "1",
        autocapture: true,
        capture_pageview: "history_change",
        enable_heatmaps: true,
        persistence: "localStorage+cookie",
        // إخفاء كل حقول الإدخال في تسجيل الجلسات
        session_recording: { maskAllInputs: true },
        before_send: (event) => (inAdminRef.current ? null : event),
      });
      if (inAdminRef.current) posthog.stopSessionRecording();
      clientRef.current = posthog;
      setAnalyticsClient(posthog);
      // المستخدم قد يكون مسجّلاً أصلاً قبل تحميل PostHog
      if (userIdRef.current) {
        posthog.identify(userIdRef.current);
        identifiedRef.current = userIdRef.current;
      }
    }

    function disable() {
      const client = clientRef.current;
      if (!client) return;
      client.opt_out_capturing();
      client.reset();
      identifiedRef.current = null;
      setAnalyticsClient(null);
      clientRef.current = null;
    }

    async function apply() {
      const allowed = readAnalyticsConsent(document.cookie);
      if (allowed) {
        await enable();
        if (clientRef.current) setAnalyticsClient(clientRef.current);
      } else disable();
      consumeLoginEvent(allowed && !!clientRef.current);
    }

    void apply();
    const onChange = () => void apply();
    window.addEventListener(CONSENT_CHANGED_EVENT, onChange);
    return () => {
      cancelled = true;
      window.removeEventListener(CONSENT_CHANGED_EVENT, onChange);
    };
  }, []);

  const userId = session?.user?.id ?? null;
  useEffect(() => {
    userIdRef.current = userId;
    const client = clientRef.current;
    if (!client) return;
    if (userId && identifiedRef.current !== userId) {
      // المعرّف الداخلي فقط، بلا خصائص (لا بريد ولا اسم)
      client.identify(userId);
      identifiedRef.current = userId;
    } else if (!userId && identifiedRef.current) {
      client.reset();
      identifiedRef.current = null;
    }
  }, [userId]);

  return null;
}
