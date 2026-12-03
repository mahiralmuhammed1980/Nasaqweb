import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/routing";
import { requireAdminPage } from "@/lib/auth/page-guards";
import { adminDateFormatter } from "@/lib/format-datetime";
import { db } from "@/lib/db";

export default async function AdminAuditPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  await requireAdminPage();
  const t = await getTranslations("AdminAudit");
  const logs = await db.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  const admins = await db.user.findMany({
    where: { id: { in: [...new Set(logs.map((l) => l.adminId))] } },
    select: { id: true, name: true },
  });
  const names = new Map(admins.map((a) => [a.id, a.name ?? a.id]));
  const date = adminDateFormatter(locale);
  return (
    <>
      <h1 className="text-2xl font-bold">{t("title")}</h1>
      <p className="text-muted-foreground mt-2 text-sm">{t("note")}</p>
      {logs.length === 0 ? (
        <p className="text-muted-foreground mt-6">{t("empty")}</p>
      ) : (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-sm" data-testid="audit-table">
            <thead>
              <tr className="border-border border-b">
                <th className="py-2 text-start">{t("when")}</th>
                <th className="py-2 text-start">{t("who")}</th>
                <th className="py-2 text-start">{t("action")}</th>
                <th className="py-2 text-start">{t("entity")}</th>
                <th className="py-2 text-start">{t("details")}</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id} className="border-border border-b align-top">
                  <td className="py-2">
                    <bdi>{date.format(l.createdAt)}</bdi>
                  </td>
                  <td className="py-2">{names.get(l.adminId) ?? l.adminId}</td>
                  <td className="py-2">{l.action}</td>
                  <td className="py-2" dir="ltr">
                    <bdi>
                      {l.entity}
                      {l.entityId ? ` · ${l.entityId}` : ""}
                    </bdi>
                  </td>
                  <td className="py-2 font-mono text-xs" dir="ltr">
                    <bdi>{l.diff ? JSON.stringify(l.diff) : ""}</bdi>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
