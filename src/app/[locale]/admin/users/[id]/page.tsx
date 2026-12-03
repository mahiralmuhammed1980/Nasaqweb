import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { isLocale } from "@/i18n/routing";
import { requireAdminPage } from "@/lib/auth/page-guards";
import { CONSENT_CHANNELS } from "@/lib/consent";
import { adminDateFormatter } from "@/lib/format-datetime";
import { getUserForAdmin } from "@/server/queries/admin-users";

export default async function AdminUserPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  await requireAdminPage();
  const [t, data] = await Promise.all([
    getTranslations("AdminUsers"),
    getUserForAdmin(id, locale),
  ]);
  if (!data) notFound();
  const { user, consent, orders } = data;
  const date = adminDateFormatter(locale);
  return (
    <div className="space-y-8">
      <p>
        <Link href="/admin/users" className="text-sm underline">
          {t("back")}
        </Link>
      </p>
      <h1 className="text-2xl font-bold">{user.name ?? user.email ?? "—"}</h1>
      <dl className="grid max-w-xl grid-cols-[max-content_1fr] gap-x-6 gap-y-2 text-sm">
        <dt className="text-muted-foreground">{t("email")}</dt>
        <dd dir="ltr" className="text-start">
          {user.email ?? "—"}
        </dd>
        <dt className="text-muted-foreground">{t("phone")}</dt>
        <dd dir="ltr" className="text-start">
          {user.phone ?? "—"}
        </dd>
        <dt className="text-muted-foreground">{t("company")}</dt>
        <dd>{user.company ?? "—"}</dd>
        <dt className="text-muted-foreground">{t("role")}</dt>
        <dd>{user.role}</dd>
        <dt className="text-muted-foreground">{t("joined")}</dt>
        <dd>
          <bdi>{date.format(user.createdAt)}</bdi>
        </dd>
        {user.lastLoginAt && (
          <>
            <dt className="text-muted-foreground">{t("lastLogin")}</dt>
            <dd>
              <bdi>{date.format(user.lastLoginAt)}</bdi>
            </dd>
          </>
        )}
      </dl>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">{t("consentTitle")}</h2>
        <ul className="text-sm">
          {CONSENT_CHANNELS.map((c) => (
            <li key={c}>
              {t(`channels.${c}`)}: {t(`status.${consent[c]}`)}
            </li>
          ))}
        </ul>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">{t("ordersTitle")}</h2>
        {orders.length === 0 ? (
          <p className="text-muted-foreground text-sm">{t("noOrders")}</p>
        ) : (
          <ul className="text-sm">
            {orders.map((o) => (
              <li key={o.id}>
                <Link
                  href={`/admin/orders/${o.id}`}
                  className="hover:underline"
                >
                  #{o.number} · {o.title ?? "—"}
                </Link>{" "}
                · {o.status} · <bdi>{date.format(o.createdAt)}</bdi>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
