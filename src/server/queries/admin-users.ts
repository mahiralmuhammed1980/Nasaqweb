import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import {
  activeConsentHolders,
  consentStatus,
  type ConsentChannelId,
  type ConsentStatus,
  type HolderRow,
} from "@/lib/consent";
import { pickTranslation } from "@/lib/localized";

export const USERS_PAGE_SIZE = 25;

export type UserFilters = {
  q?: string;
  channel?: ConsentChannelId;
  state?: ConsentStatus;
  page: number;
};

/** معرّفات المستخدمين الذين حالتهم الحالية على القناة = state (آخر سجل مطابق للمعرّف أو البريد أو الهاتف). */
async function userIdsByConsent(
  channel: ConsentChannelId,
  state: ConsentStatus,
): Promise<string[]> {
  const latest = Prisma.sql`(
    SELECT r.granted, r.verified FROM "ConsentRecord" r
    WHERE r.channel = ${channel}::"ConsentChannel"
      AND (r."userId" = u.id
        OR (u.email IS NOT NULL AND r.email = u.email)
        OR (u.phone IS NOT NULL AND r.phone = u.phone))
    ORDER BY r."createdAt" DESC, r.id DESC LIMIT 1
  )`;
  const cond =
    state === "NONE"
      ? Prisma.sql`NOT EXISTS (
          SELECT 1 FROM "ConsentRecord" r WHERE r.channel = ${channel}::"ConsentChannel"
            AND (r."userId" = u.id OR (u.email IS NOT NULL AND r.email = u.email)
              OR (u.phone IS NOT NULL AND r.phone = u.phone)))`
      : state === "ACTIVE"
        ? Prisma.sql`COALESCE((SELECT granted AND verified FROM ${latest} l), false)`
        : state === "PENDING"
          ? Prisma.sql`COALESCE((SELECT granted AND NOT verified FROM ${latest} l), false)`
          : Prisma.sql`COALESCE((SELECT NOT granted FROM ${latest} l), false)`;
  const rows = await db.$queryRaw<{ id: string }[]>(
    Prisma.sql`SELECT u.id FROM "User" u WHERE ${cond}`,
  );
  return rows.map((r) => r.id);
}

export async function listUsers(filters: UserFilters) {
  const where: Prisma.UserWhereInput = {};
  if (filters.q) {
    const contains = { contains: filters.q, mode: "insensitive" as const };
    where.OR = [{ name: contains }, { email: contains }, { phone: contains }];
  }
  if (filters.channel && filters.state)
    where.id = { in: await userIdsByConsent(filters.channel, filters.state) };

  const [users, total] = await Promise.all([
    db.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (filters.page - 1) * USERS_PAGE_SIZE,
      take: USERS_PAGE_SIZE,
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        createdAt: true,
        _count: { select: { orders: true } },
      },
    }),
    db.user.count({ where }),
  ]);

  // حالة كل قناة للمستخدمين المعروضين فقط (استعلام واحد)
  const records = users.length
    ? await db.consentRecord.findMany({
        where: {
          OR: [
            { userId: { in: users.map((u) => u.id) } },
            { email: { in: users.flatMap((u) => (u.email ? [u.email] : [])) } },
            { phone: { in: users.flatMap((u) => (u.phone ? [u.phone] : [])) } },
          ],
        },
        select: {
          channel: true,
          granted: true,
          verified: true,
          createdAt: true,
          userId: true,
          email: true,
          phone: true,
        },
      })
    : [];
  return {
    total,
    pages: Math.max(1, Math.ceil(total / USERS_PAGE_SIZE)),
    items: users.map((u) => ({
      ...u,
      consent: consentStatus(
        records.filter(
          (r) =>
            r.userId === u.id ||
            (u.email && r.email === u.email) ||
            (u.phone && r.phone === u.phone),
        ),
      ),
    })),
  };
}

export async function getUserForAdmin(id: string, locale: "ar" | "en") {
  const user = await db.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      company: true,
      role: true,
      createdAt: true,
      lastLoginAt: true,
    },
  });
  if (!user) return null;
  const [orders, records] = await Promise.all([
    db.orderRequest.findMany({
      where: { userId: id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        number: true,
        status: true,
        createdAt: true,
        product: { select: { translations: true } },
        hardware: { select: { translations: true } },
      },
    }),
    db.consentRecord.findMany({
      where: {
        OR: [
          { userId: id },
          ...(user.email ? [{ email: user.email }] : []),
          ...(user.phone ? [{ phone: user.phone }] : []),
        ],
      },
      select: { channel: true, granted: true, verified: true, createdAt: true },
    }),
  ]);
  return {
    user,
    consent: consentStatus(records),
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

export type ExportRow = {
  name: string;
  email: string;
  phone: string;
  consentedAt: Date;
  source: string;
  products: string;
};

/**
 * صفوف التصدير التسويقي: الموافقون حالياً (granted + verified) على القناة فقط،
 * مستخدمون وزوار (النماذج العامة). التطبيقات = ما طلبوه (PostHog لا يحمل هوية، فلا «شاهدها»).
 */
export async function listActiveConsentersForExport(
  channel: ConsentChannelId,
): Promise<ExportRow[]> {
  const records = await db.consentRecord.findMany({
    where: { channel },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      channel: true,
      granted: true,
      verified: true,
      createdAt: true,
      email: true,
      phone: true,
      userId: true,
      source: true,
    },
  });
  const holders: HolderRow[] = activeConsentHolders(
    records.map((r) => ({ ...r })),
    channel,
  );
  if (holders.length === 0) return [];

  const emails = holders.flatMap((h) => (h.email ? [h.email] : []));
  const phones = holders.flatMap((h) => (h.phone ? [h.phone] : []));
  const userIds = holders.flatMap((h) => (h.userId ? [h.userId] : []));
  const [users, orders] = await Promise.all([
    db.user.findMany({
      where: {
        OR: [
          { id: { in: userIds } },
          { email: { in: emails } },
          { phone: { in: phones } },
        ],
      },
      select: { id: true, name: true, email: true, phone: true },
    }),
    db.orderRequest.findMany({
      where: {
        OR: [{ email: { in: emails } }, { phone: { in: phones } }],
      },
      orderBy: { createdAt: "desc" },
      select: {
        name: true,
        email: true,
        phone: true,
        product: { select: { translations: true } },
        hardware: { select: { translations: true } },
      },
    }),
  ]);
  return holders.map((h) => {
    const user = users.find(
      (u) =>
        (h.userId && u.id === h.userId) ||
        (h.email && u.email === h.email) ||
        (h.phone && u.phone === h.phone),
    );
    const mine = orders.filter(
      (o) =>
        (h.email && o.email?.toLowerCase() === h.email.toLowerCase()) ||
        (h.phone && o.phone === h.phone),
    );
    const products = [
      ...new Set(
        mine.flatMap((o) => {
          const name =
            pickTranslation(o.product?.translations ?? [], "ar")?.name ??
            pickTranslation(o.hardware?.translations ?? [], "ar")?.name;
          return name ? [name] : [];
        }),
      ),
    ];
    return {
      name: user?.name ?? mine[0]?.name ?? "",
      email: h.email ?? user?.email ?? mine[0]?.email ?? "",
      phone: h.phone ?? user?.phone ?? mine[0]?.phone ?? "",
      consentedAt: h.createdAt,
      source: h.source,
      products: products.join(" | "),
    };
  });
}
