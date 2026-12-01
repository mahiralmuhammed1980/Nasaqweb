import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

/**
 * `pg` يعامل sslmode=prefer|require|verify-ca كأنه verify-full اليوم ويحذّر من تغيير ذلك لاحقاً.
 * نثبّت verify-full صراحة (السلوك الحالي نفسه) فيزول التحذير ولا يضعف التحقق مستقبلاً.
 */
export function withStrictSsl(url: string | undefined): string | undefined {
  return url?.replace(
    /([?&]sslmode=)(prefer|require|verify-ca)(?=&|$)/,
    "$1verify-full",
  );
}

function createClient() {
  const adapter = new PrismaPg({
    connectionString: withStrictSsl(process.env.DATABASE_URL),
  });
  return new PrismaClient({ adapter });
}

export const db = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
