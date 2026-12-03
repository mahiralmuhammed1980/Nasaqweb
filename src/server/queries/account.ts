import { db } from "@/lib/db";
import { pickTranslation } from "@/lib/localized";
import type { Locale } from "@/i18n/routing";
import { consentStatusFor } from "@/server/consent";

/** كل ما تحتاجه صفحة الحساب. المعرّف يأتي من الجلسة دائماً. */
export async function getAccountData(userId: string, locale: Locale) {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      company: true,
      locale: true,
      onboardedAt: true,
    },
  });
  if (!user) return null;
  const [orders, consent] = await Promise.all([
    db.orderRequest.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        number: true,
        status: true,
        createdAt: true,
        product: { select: { translations: true } },
        hardware: { select: { translations: true } },
      },
    }),
    consentStatusFor({
      userId,
      email: user.email ?? undefined,
      phone: user.phone ?? undefined,
    }),
  ]);
  return {
    user,
    consent,
    orders: orders.map((o) => ({
      id: o.id,
      number: o.number,
      status: o.status,
      createdAt: o.createdAt,
      title:
        pickTranslation(o.product?.translations ?? [], locale)?.name ??
        pickTranslation(o.hardware?.translations ?? [], locale)?.name ??
        null,
    })),
  };
}
