import { db } from "@/lib/db";
import { pickTranslation } from "@/lib/localized";

const DAY = 24 * 3600 * 1000;

/** إحصاءات الطلبات من قاعدة البيانات (لا تعتمد على PostHog). */
export async function getOrderStats(now = new Date()) {
  const startOfToday = new Date(now);
  startOfToday.setUTCHours(0, 0, 0, 0);
  const weekAgo = new Date(now.getTime() - 7 * DAY);
  const monthAgo = new Date(now.getTime() - 30 * DAY);
  const [today, week, byStatus, perProduct] = await Promise.all([
    db.orderRequest.count({
      where: { createdAt: { gte: startOfToday }, status: { not: "SPAM" } },
    }),
    db.orderRequest.count({
      where: { createdAt: { gte: weekAgo }, status: { not: "SPAM" } },
    }),
    db.orderRequest.groupBy({
      by: ["status"],
      _count: { _all: true },
      where: { createdAt: { gte: monthAgo } },
    }),
    db.orderRequest.groupBy({
      by: ["productId"],
      _count: { _all: true },
      where: {
        createdAt: { gte: monthAgo },
        productId: { not: null },
        status: { not: "SPAM" },
      },
      orderBy: { _count: { productId: "desc" } },
      take: 5,
    }),
  ]);
  const statuses = Object.fromEntries(
    byStatus.map((r) => [r.status, r._count._all]),
  ) as Record<string, number>;
  const decided = (statuses.WON ?? 0) + (statuses.LOST ?? 0);
  return {
    today,
    week,
    statuses,
    /** نسبة الربح = WON ÷ (WON + LOST) خلال 30 يوماً؛ null إن لم يُحسم شيء */
    wonRate: decided > 0 ? (statuses.WON ?? 0) / decided : null,
    perProduct: perProduct.flatMap((r) =>
      r.productId ? [{ productId: r.productId, count: r._count._all }] : [],
    ),
  };
}

/** أسماء المنتجات (بالعربية احتياطاً) لمعرّفات PostHog/الطلبات. */
export async function productNames(
  ids: readonly string[],
  locale: "ar" | "en",
): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const products = await db.product.findMany({
    where: { id: { in: [...ids] } },
    select: { id: true, translations: true },
  });
  return new Map(
    products.map((p) => [
      p.id,
      pickTranslation(p.translations, locale)?.name ?? p.id,
    ]),
  );
}
