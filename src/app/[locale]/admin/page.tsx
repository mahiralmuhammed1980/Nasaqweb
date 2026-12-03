import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { isLocale } from "@/i18n/routing";
import { requireAdminPage } from "@/lib/auth/page-guards";
import { db } from "@/lib/db";
import {
  conversionRate,
  fetchProductAnalytics,
  posthogApiHost,
} from "@/lib/analytics/posthog-query";
import { getOrderStats, productNames } from "@/server/queries/admin-stats";
import { getRateLimitHealth } from "@/lib/security/rate-limit";
import { isTurnstileConfigured } from "@/lib/security/turnstile";

const CREATE = [
  { key: "newProduct", href: "/admin/products/new" },
  { key: "newOffer", href: "/admin/offers/new" },
  { key: "newHardware", href: "/admin/hardware/new" },
  { key: "newCategory", href: "/admin/categories" },
] as const;

export default async function AdminHome({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  await requireAdminPage();
  const t = await getTranslations("Admin");
  const [newOrders, newMessages, rateLimit, stats, analytics] =
    await Promise.all([
      db.orderRequest.count({ where: { status: "NEW" } }),
      db.contactMessage.count({ where: { status: "NEW" } }),
      getRateLimitHealth(),
      getOrderStats(),
      fetchProductAnalytics(),
    ]);
  const ids = [
    ...new Set([
      ...stats.perProduct.map((p) => p.productId),
      ...(analytics.status === "ok"
        ? analytics.rows.map((r) => r.productId)
        : []),
    ]),
  ];
  const names = await productNames(ids, locale);
  const pct = new Intl.NumberFormat(locale, {
    style: "percent",
    maximumFractionDigits: 1,
    numberingSystem: "latn",
  });
  const posthogProject = process.env.POSTHOG_PROJECT_ID;
  // تعطّل Redis يُبقي النماذج تعمل لكن بلا حماية: لا نتركه صامتاً. التحذيرات في الإنتاج فقط.
  const production = process.env.VERCEL_ENV === "production";
  const warnings: string[] = [];
  if (rateLimit.status === "failed") warnings.push("failed");
  else if (production && rateLimit.status === "memory") warnings.push("memory");
  if (production && !isTurnstileConfigured()) warnings.push("noTurnstile");

  return (
    <div className="space-y-10">
      <h1 className="text-2xl font-bold">{t("title")}</h1>

      {warnings.length > 0 && (
        <section
          aria-labelledby="protection-title"
          role="alert"
          className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-900"
        >
          <h2 id="protection-title" className="font-semibold">
            {t("protection.title")}
          </h2>
          <ul className="list-disc space-y-1 ps-5 text-sm">
            {warnings.map((key) => (
              <li key={key}>{t(`protection.${key}`)}</li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="inbox-title" className="space-y-3">
        <h2 id="inbox-title" className="text-lg font-semibold">
          {t("inbox")}
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          <li>
            <Link
              href="/admin/orders?status=NEW"
              className="border-border hover:bg-muted block rounded-xl border p-4"
            >
              <span className="block text-3xl font-bold">{newOrders}</span>
              <span className="text-muted-foreground text-sm">
                {t("newOrders")}
              </span>
            </Link>
          </li>
          <li>
            <Link
              href="/admin/messages"
              className="border-border hover:bg-muted block rounded-xl border p-4"
            >
              <span className="block text-3xl font-bold">{newMessages}</span>
              <span className="text-muted-foreground text-sm">
                {t("newMessages")}
              </span>
            </Link>
          </li>
        </ul>
      </section>

      <section aria-labelledby="stats-title" className="space-y-4">
        <h2 id="stats-title" className="text-lg font-semibold">
          {t("stats.title")}
        </h2>
        <ul className="grid gap-3 sm:grid-cols-3" data-testid="order-stats">
          <li className="border-border rounded-xl border p-4">
            <span className="block text-3xl font-bold">{stats.today}</span>
            <span className="text-muted-foreground text-sm">
              {t("stats.today")}
            </span>
          </li>
          <li className="border-border rounded-xl border p-4">
            <span className="block text-3xl font-bold">{stats.week}</span>
            <span className="text-muted-foreground text-sm">
              {t("stats.week")}
            </span>
          </li>
          <li className="border-border rounded-xl border p-4">
            <span className="block text-3xl font-bold">
              {stats.wonRate === null ? "—" : pct.format(stats.wonRate)}
            </span>
            <span className="text-muted-foreground text-sm">
              {t("stats.wonRate")}
            </span>
          </li>
        </ul>
        <div className="grid gap-6 sm:grid-cols-2">
          <div>
            <h3 className="text-sm font-semibold">{t("stats.byStatus")}</h3>
            <ul className="mt-2 text-sm">
              {(
                ["NEW", "CONTACTED", "QUOTED", "WON", "LOST", "SPAM"] as const
              ).map((s) => (
                <li key={s} className="flex justify-between">
                  <span>{t(`stats.statuses.${s}`)}</span>
                  <span>{stats.statuses[s] ?? 0}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold">{t("stats.topOrdered")}</h3>
            {stats.perProduct.length === 0 ? (
              <p className="text-muted-foreground mt-2 text-sm">
                {t("stats.none")}
              </p>
            ) : (
              <ul className="mt-2 text-sm">
                {stats.perProduct.map((p) => (
                  <li key={p.productId} className="flex justify-between">
                    <span>{names.get(p.productId) ?? p.productId}</span>
                    <span>{p.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold">{t("stats.behaviorTitle")}</h3>
          {analytics.status === "unconfigured" && (
            <p className="text-muted-foreground text-sm">
              {t("stats.posthogUnconfigured")}
            </p>
          )}
          {analytics.status === "error" && (
            <p role="alert" className="text-sm text-amber-800">
              {t("stats.posthogError")}
            </p>
          )}
          {analytics.status === "ok" &&
            (analytics.rows.length === 0 ? (
              <p className="text-muted-foreground text-sm">{t("stats.none")}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm" data-testid="behavior-stats">
                  <thead>
                    <tr className="border-border border-b">
                      <th className="py-2 text-start">{t("stats.product")}</th>
                      <th className="py-2 text-start">{t("stats.views")}</th>
                      <th className="py-2 text-start">{t("stats.previews")}</th>
                      <th className="py-2 text-start">{t("stats.requests")}</th>
                      <th className="py-2 text-start">
                        {t("stats.conversion")}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {analytics.rows.map((r) => (
                      <tr key={r.productId} className="border-border border-b">
                        <td className="py-2">
                          {names.get(r.productId) ?? r.productId}
                        </td>
                        <td className="py-2">{r.views}</td>
                        <td className="py-2">{r.previews}</td>
                        <td className="py-2">{r.orders}</td>
                        <td className="py-2">
                          {pct.format(conversionRate(r))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          {posthogProject && (
            <a
              href={`${posthogApiHost(process.env.NEXT_PUBLIC_POSTHOG_HOST)}/project/${encodeURIComponent(posthogProject)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm underline"
            >
              {t("stats.openPosthog")}
            </a>
          )}
        </div>
      </section>

      <section aria-labelledby="create-title" className="space-y-3">
        <h2 id="create-title" className="text-lg font-semibold">
          {t("quickCreate")}
        </h2>
        <div className="flex flex-wrap gap-3">
          {CREATE.map(({ key, href }) => (
            <Button key={key} asChild>
              <Link href={href}>{t(`actions.${key}`)}</Link>
            </Button>
          ))}
        </div>
      </section>
    </div>
  );
}
