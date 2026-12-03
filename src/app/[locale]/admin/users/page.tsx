import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { isLocale } from "@/i18n/routing";
import { requireAdminPage } from "@/lib/auth/page-guards";
import {
  CONSENT_CHANNELS,
  type ConsentChannelId,
  type ConsentStatus,
} from "@/lib/consent";
import { fieldClass } from "@/components/forms/form-field";
import { listUsers } from "@/server/queries/admin-users";

const STATES: ConsentStatus[] = ["ACTIVE", "PENDING", "REVOKED", "NONE"];

function first(v: string | string[] | undefined) {
  return (Array.isArray(v) ? v[0] : v) || undefined;
}

export default async function AdminUsersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  await requireAdminPage();
  const raw = await searchParams;
  const channel = CONSENT_CHANNELS.find((c) => c === first(raw.channel));
  const state = STATES.find((s) => s === first(raw.state));
  const page = Math.max(1, Number(first(raw.page)) || 1);
  const q = first(raw.q)?.slice(0, 100);
  const t = await getTranslations("AdminUsers");
  const result = await listUsers({
    q,
    channel: channel && state ? channel : undefined,
    state: channel && state ? state : undefined,
    page,
  });

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold">{t("title")}</h1>

      <form
        method="get"
        className="flex flex-wrap items-end gap-3"
        role="search"
      >
        <label className="space-y-1 text-sm">
          <span className="block font-medium">{t("search")}</span>
          <input name="q" defaultValue={q} className={fieldClass} />
        </label>
        <label className="space-y-1 text-sm">
          <span className="block font-medium">{t("channel")}</span>
          <select
            name="channel"
            defaultValue={channel ?? ""}
            className={fieldClass}
          >
            <option value="">{t("any")}</option>
            {CONSENT_CHANNELS.map((c) => (
              <option key={c} value={c}>
                {t(`channels.${c}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm">
          <span className="block font-medium">{t("state")}</span>
          <select
            name="state"
            defaultValue={state ?? ""}
            className={fieldClass}
          >
            <option value="">{t("any")}</option>
            {STATES.map((s) => (
              <option key={s} value={s}>
                {t(`status.${s}`)}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit">{t("filter")}</Button>
      </form>

      <section
        aria-labelledby="export-title"
        className="border-border space-y-2 rounded-xl border p-4"
      >
        <h2 id="export-title" className="font-semibold">
          {t("export.title")}
        </h2>
        <p className="text-muted-foreground text-sm">{t("export.note")}</p>
        <div className="flex flex-wrap gap-2">
          {CONSENT_CHANNELS.map((c: ConsentChannelId) => (
            <Button key={c} asChild variant="outline" size="sm">
              <a href={`/${locale}/admin/users/export?channel=${c}`} download>
                {t("export.button", { channel: t(`channels.${c}`) })}
              </a>
            </Button>
          ))}
        </div>
      </section>

      <p className="text-muted-foreground text-sm">
        {t("total", { count: result.total })}
      </p>
      {result.items.length === 0 ? (
        <p className="text-muted-foreground">{t("empty")}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm" data-testid="users-table">
            <thead>
              <tr className="border-border border-b">
                <th className="py-2 text-start">{t("name")}</th>
                <th className="py-2 text-start">{t("contact")}</th>
                {CONSENT_CHANNELS.map((c) => (
                  <th key={c} className="py-2 text-start">
                    {t(`channels.${c}`)}
                  </th>
                ))}
                <th className="py-2 text-start">{t("orders")}</th>
              </tr>
            </thead>
            <tbody>
              {result.items.map((u) => (
                <tr key={u.id} className="border-border border-b">
                  <td className="py-2">
                    <Link
                      href={`/admin/users/${u.id}`}
                      className="hover:underline"
                    >
                      {u.name ?? "—"}
                    </Link>
                  </td>
                  <td className="py-2" dir="ltr">
                    <bdi>{u.email ?? u.phone ?? "—"}</bdi>
                  </td>
                  {CONSENT_CHANNELS.map((c) => (
                    <td key={c} className="py-2">
                      {t(`status.${u.consent[c]}`)}
                    </td>
                  ))}
                  <td className="py-2">{u._count.orders}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {result.pages > 1 && (
        <nav aria-label={t("pagination")} className="flex gap-3 text-sm">
          {page > 1 && (
            <Link
              href={{
                pathname: "/admin/users",
                query: {
                  ...(q ? { q } : {}),
                  ...(channel && state ? { channel, state } : {}),
                  page: page - 1,
                },
              }}
              className="underline"
            >
              {t("prev")}
            </Link>
          )}
          <span>{t("pageOf", { page, pages: result.pages })}</span>
          {page < result.pages && (
            <Link
              href={{
                pathname: "/admin/users",
                query: {
                  ...(q ? { q } : {}),
                  ...(channel && state ? { channel, state } : {}),
                  page: page + 1,
                },
              }}
              className="underline"
            >
              {t("next")}
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
