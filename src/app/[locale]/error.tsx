"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

/** صفحة الخطأ 500 المخصّصة: لا تُظهر تفاصيل تقنية للزائر. */
export default function ErrorPage({ reset }: { reset: () => void }) {
  const t = useTranslations("ErrorPage");
  return (
    <section className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="text-3xl font-bold">{t("title")}</h1>
      <p className="text-muted-foreground mt-3">{t("description")}</p>
      <Button className="mt-6" onClick={reset}>
        {t("retry")}
      </Button>
    </section>
  );
}
