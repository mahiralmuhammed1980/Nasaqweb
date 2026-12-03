import { getTranslations, setRequestLocale } from "next-intl/server";
import { ConsentToggles } from "@/components/account/consent-toggles";
import { DeleteAccount } from "@/components/account/delete-account";
import { ProfileForm } from "@/components/account/profile-form";
import { Link, redirect } from "@/i18n/navigation";
import { isLocale } from "@/i18n/routing";
import { adminDateFormatter } from "@/lib/format-datetime";
import { requireUserPage } from "@/lib/auth/page-guards";
import { notFound } from "next/navigation";
import { getAccountData } from "@/server/queries/account";

export default async function AccountPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const session = await requireUserPage(locale, "/account");
  const t = await getTranslations("Account");
  const data = await getAccountData(session.id, locale);
  if (!data) notFound();
  if (!data.user.onboardedAt) redirect({ href: "/welcome", locale });
  const { user, orders, consent } = data;
  const date = adminDateFormatter(locale);

  return (
    <section className="mx-auto max-w-3xl space-y-12 px-4 py-12">
      <header>
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <p className="text-muted-foreground mt-2">
          {t("welcome", { name: user.name ?? "" })}
        </p>
      </header>

      <div className="space-y-4">
        <h2 className="text-xl font-bold">{t("profile.title")}</h2>
        <ProfileForm
          defaults={{
            name: user.name ?? "",
            phone: user.phone ?? "",
            company: user.company ?? "",
            locale: user.locale === "en" ? "en" : "ar",
          }}
        />
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-bold">{t("orders.title")}</h2>
        {orders.length === 0 ? (
          <p className="text-muted-foreground">{t("orders.empty")}</p>
        ) : (
          <ul
            className="divide-border border-border divide-y rounded-xl border"
            data-testid="my-orders"
          >
            {orders.map((order) => (
              <li
                key={order.id}
                className="flex flex-wrap items-center justify-between gap-2 p-4"
              >
                <div>
                  <p className="font-medium">
                    #{order.number} · {order.title ?? t("orders.untitled")}
                  </p>
                  <p className="text-muted-foreground text-sm">
                    {date.format(order.createdAt)}
                  </p>
                </div>
                <span className="bg-muted rounded-full px-3 py-1 text-xs font-medium">
                  {t(`orders.statuses.${order.status}`)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-bold">{t("consent.title")}</h2>
        <p className="text-muted-foreground text-sm">{t("consent.intro")}</p>
        <ConsentToggles initial={consent} />
      </div>

      {session.role === "USER" && (
        <div className="space-y-4">
          <h2 className="text-xl font-bold">{t("delete.title")}</h2>
          <p className="text-muted-foreground text-sm">{t("delete.intro")}</p>
          <DeleteAccount />
        </div>
      )}

      <p className="text-muted-foreground text-sm">
        <Link href="/privacy" className="underline">
          {t("privacyLink")}
        </Link>
      </p>
    </section>
  );
}
