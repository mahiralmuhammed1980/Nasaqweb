export type ProductAnalyticsRow = {
  productId: string;
  views: number;
  previews: number;
  orders: number;
};

export type ProductAnalytics =
  | { status: "unconfigured" }
  | { status: "error" }
  | { status: "ok"; rows: ProductAnalyticsRow[] };

/** نسبة التحويل من مشاهدة إلى طلب (0..1)، وصفر عند غياب المشاهدات. */
export function conversionRate(
  row: Pick<ProductAnalyticsRow, "views" | "orders">,
) {
  return row.views > 0 ? Math.min(1, row.orders / row.views) : 0;
}

/** عنوان واجهة الإدارة (API) من عنوان الإدخال: eu.i.posthog.com ← eu.posthog.com. */
export function posthogApiHost(ingestHost: string | undefined): string {
  const host = (ingestHost || "https://eu.i.posthog.com").replace(/\/+$/, "");
  return host.replace(
    /^(https:\/\/[a-z0-9-]+)\.i\.posthog\.com$/,
    "$1.posthog.com",
  );
}

const QUERY = `
SELECT properties.product_id AS product_id,
  countIf(event = 'product_viewed') AS views,
  countIf(event = 'product_preview_opened') AS previews,
  countIf(event = 'order_request_submitted') AS orders
FROM events
WHERE timestamp > now() - INTERVAL 30 DAY
  AND event IN ('product_viewed', 'product_preview_opened', 'order_request_submitted')
  AND properties.product_id IS NOT NULL
GROUP BY product_id
ORDER BY views DESC
LIMIT 50`;

export function parseProductRows(results: unknown): ProductAnalyticsRow[] {
  if (!Array.isArray(results)) return [];
  const rows: ProductAnalyticsRow[] = [];
  for (const item of results) {
    if (!Array.isArray(item)) continue;
    const [productId, views, previews, orders] = item;
    if (typeof productId !== "string" || !productId) continue;
    rows.push({
      productId,
      views: Number(views) || 0,
      previews: Number(previews) || 0,
      orders: Number(orders) || 0,
    });
  }
  return rows;
}

/**
 * مشاهدات المنتجات وفتح المعاينة والطلبات خلال 30 يوماً من PostHog (Query API بمفتاح خادم).
 * بلا مفاتيح أو عند الفشل لا نرمي: اللوحة تعرض بيانات قاعدة البيانات وتخبر المدير بحالة PostHog.
 */
export async function fetchProductAnalytics(): Promise<ProductAnalytics> {
  const key = process.env.POSTHOG_PERSONAL_API_KEY;
  const project = process.env.POSTHOG_PROJECT_ID;
  if (!key || !project) return { status: "unconfigured" };
  try {
    const response = await fetch(
      `${posthogApiHost(process.env.NEXT_PUBLIC_POSTHOG_HOST)}/api/projects/${encodeURIComponent(project)}/query/`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${key}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ query: { kind: "HogQLQuery", query: QUERY } }),
        next: { revalidate: 300 },
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!response.ok) return { status: "error" };
    const json: unknown = await response.json();
    const results =
      typeof json === "object" && json !== null
        ? (json as { results?: unknown }).results
        : undefined;
    return { status: "ok", rows: parseProductRows(results) };
  } catch {
    return { status: "error" };
  }
}
