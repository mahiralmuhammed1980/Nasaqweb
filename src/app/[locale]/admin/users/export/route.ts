import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/guards";
import { CONSENT_CHANNELS, type ConsentChannelId } from "@/lib/consent";
import { toCsv } from "@/lib/csv";
import { writeAudit } from "@/server/audit";
import { listActiveConsentersForExport } from "@/server/queries/admin-users";

const HEADERS = [
  "name",
  "email",
  "phone",
  "consentedAt",
  "source",
  "products",
] as const;

/**
 * تصدير CSV للموافقين حالياً على قناة واحدة (SPEC §8.3). للمدير فقط والفحص داخل المعالج (قاعدة 1).
 * كل عملية تصدير تُسجَّل في AuditLog (القناة والعدد فقط، بلا بيانات شخصية).
 */
export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN")
    return new NextResponse("Not Found", { status: 404 });

  const channel = request.nextUrl.searchParams.get("channel");
  if (!CONSENT_CHANNELS.includes(channel as ConsentChannelId))
    return new NextResponse("Bad Request", { status: 400 });

  const rows = await listActiveConsentersForExport(channel as ConsentChannelId);
  await writeAudit({
    adminId: user.id,
    action: "EXPORT_CONSENT",
    entity: "ConsentRecord",
    entityId: channel,
    diff: { count: rows.length },
  });

  return new NextResponse(
    toCsv(
      HEADERS,
      rows.map((r) => [
        r.name,
        r.email,
        r.phone,
        r.consentedAt,
        r.source,
        r.products,
      ]),
    ),
    {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="consent-${channel?.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv"`,
        "Cache-Control": "no-store",
      },
    },
  );
}
