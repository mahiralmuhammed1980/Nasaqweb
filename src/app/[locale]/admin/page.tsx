import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { isLocale } from "@/i18n/routing";
import { requireAdminPage } from "@/lib/auth/page-guards";
import { db } from "@/lib/db";

const CREATE = [
  { key: "newProduct", href: "/admin/products/new" },
  { key: "newOffer", href: "/admin/offers/new" },
  { key: "newHardware", href: "/admin/hardware/new" },
  { key: "newCategory", href: "/admin/categories" },
] as const;

export default async function AdminHome({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  setRequestLocale(locale);
  await requireAdminPage(locale, "/admin");
  const t = await getTranslations("Admin");
  const [newOrders, newMessages] = await Promise.all([
    db.orderRequest.count({ where: { status: "NEW" } }),
    db.contactMessage.count({ where: { status: "NEW" } }),
  ]);

  return (
    <div className="space-y-10">
      <h1 className="text-2xl font-bold">{t("title")}</h1>

      <section aria-labelledby="inbox-title" className="space-y-3">
        <h2 id="inbox-title" className="text-lg font-semibold">
          {t("inbox")}
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          <li>
            <Link
              href="/admin/orders?status=NEW"
              className="border-border hover:bg-muted block rounded-xl border p-4"
            >
              <span className="block text-3xl font-bold">{newOrders}</span>
              <span className="text-muted-foreground text-sm">
                {t("newOrders")}
              </span>
            </Link>
          </li>
          <li>
            <Link
              href="/admin/messages"
              className="border-border hover:bg-muted block rounded-xl border p-4"
            >
              <span className="block text-3xl font-bold">{newMessages}</span>
              <span className="text-muted-foreground text-sm">
                {t("newMessages")}
              </span>
            </Link>
          </li>
        </ul>
      </section>

      <section aria-labelledby="create-title" className="space-y-3">
        <h2 id="create-title" className="text-lg font-semibold">
          {t("quickCreate")}
        </h2>
        <div className="flex flex-wrap gap-3">
          {CREATE.map(({ key, href }) => (
            <Button key={key} asChild>
              <Link href={href}>{t(`actions.${key}`)}</Link>
            </Button>
          ))}
        </div>
        <p className="text-muted-foreground text-sm">{t("statsLater")}</p>
      </section>
    </div>
  );
}
