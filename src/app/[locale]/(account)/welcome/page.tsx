import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { WelcomeForm } from "@/components/account/welcome-form";
import { redirect } from "@/i18n/navigation";
import { isLocale } from "@/i18n/routing";
import { requireUserPage } from "@/lib/auth/page-guards";
import { getAccountData } from "@/server/queries/account";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function WelcomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  const session = await requireUserPage(locale, "/welcome");
  const data = await getAccountData(session.id, locale);
  if (!data) notFound();
  if (data.user.onboardedAt) redirect({ href: "/account", locale });
  const t = await getTranslations("Welcome");
  return (
    <section className="mx-auto max-w-xl space-y-6 px-4 py-12">
      <header>
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <p className="text-muted-foreground mt-2">{t("intro")}</p>
      </header>
      <WelcomeForm
        defaults={{
          name: data.user.name ?? "",
          phone: data.user.phone ?? "",
          hasEmail: !!data.user.email,
        }}
      />
    </section>
  );
}
