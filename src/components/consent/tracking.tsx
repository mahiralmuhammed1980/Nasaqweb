"use client";

import { useEffect, useRef, type ReactNode } from "react";
import {
  track,
  type AnalyticsEventName,
  type AnalyticsEvents,
} from "@/lib/analytics/track";

type EventProps<E extends AnalyticsEventName> = {
  event: E;
  props: AnalyticsEvents[E];
};

/** يرسل الحدث مرة واحدة عند عرض الصفحة (مثل product_viewed). لا يرسل شيئاً بلا موافقة. */
export function TrackView<E extends AnalyticsEventName>({
  event,
  props,
}: EventProps<E>) {
  const sent = useRef(false);
  const serialized = JSON.stringify(props);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    track(event, JSON.parse(serialized) as AnalyticsEvents[E]);
  }, [event, serialized]);
  return null;
}

/** يرسل الحدث مرة واحدة حين يظهر العنصر في الشاشة (مثل offer_viewed). */
export function TrackOnView<E extends AnalyticsEventName>({
  event,
  props,
  children,
  className,
}: EventProps<E> & { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const serialized = JSON.stringify(props);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();
        track(event, JSON.parse(serialized) as AnalyticsEvents[E]);
      },
      { threshold: 0.5 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [event, serialized]);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

/** يرسل article_read عند تمرير 75% من المقال (مرة واحدة). */
export function ArticleReadTracker({
  articleId,
  productId,
}: {
  articleId: string;
  productId?: string;
}) {
  useEffect(() => {
    let sent = false;
    function onScroll() {
      if (sent) return;
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - window.innerHeight;
      const progress =
        scrollable <= 0 ? 1 : (window.scrollY + 1) / (scrollable + 1);
      if (progress < 0.75) return;
      sent = true;
      window.removeEventListener("scroll", onScroll);
      track("article_read", { article_id: articleId, product_id: productId });
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [articleId, productId]);
  return null;
}

/** رابط تحميل النسخة التجريبية مع تتبّع النقر. */
export function TrialDownloadLink({
  href,
  productId,
  className,
  children,
}: {
  href: string;
  productId: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      rel="noopener noreferrer"
      className={className}
      onClick={() => track("trial_download_clicked", { product_id: productId })}
    >
      {children}
    </a>
  );
}

/** يرسل search_performed حين تُعرض نتائج بحث بنص (مرة لكل نص ونتيجة). */
export function SearchTracker({
  query,
  resultsCount,
}: {
  query: string | undefined;
  resultsCount: number;
}) {
  useEffect(() => {
    if (!query) return;
    track("search_performed", { query, results_count: resultsCount });
  }, [query, resultsCount]);
  return null;
}
