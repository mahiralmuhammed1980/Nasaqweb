import { db } from "@/lib/db";

const TTL_MS = 60_000;
let cache: { at: number; origins: string[] } | null = null;

/**
 * مضيفات المعاينة الحية للمنتجات المنشورة (لـ frame-src). مخبأة دقيقة واحدة داخل النسخة:
 * معاينة نطاق جديد قد تتأخر حتى دقيقة بعد نشر المنتج. عند فشل القاعدة نعيد آخر قائمة معروفة أو فارغة (أشدّ).
 */
export async function getDemoOrigins(): Promise<string[]> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.origins;
  try {
    const rows = await db.product.findMany({
      where: {
        status: "PUBLISHED",
        demoEmbeddable: true,
        demoUrl: { not: null },
      },
      select: { demoUrl: true },
    });
    const origins = new Set<string>();
    for (const { demoUrl } of rows) {
      try {
        if (demoUrl) origins.add(new URL(demoUrl).origin);
      } catch {
        // رابط غير صالح: يتجاهل
      }
    }
    cache = { at: Date.now(), origins: [...origins] };
  } catch {
    cache = { at: Date.now(), origins: cache?.origins ?? [] };
  }
  return cache.origins;
}
