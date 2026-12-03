"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { deleteAccount } from "@/server/actions/account";

export function DeleteAccount() {
  const t = useTranslations("Account.delete");
  const router = useRouter();
  const [step, setStep] = useState<"idle" | "confirm">("idle");
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);

  if (step === "idle") {
    return (
      <Button
        type="button"
        variant="outline"
        onClick={() => setStep("confirm")}
      >
        {t("start")}
      </Button>
    );
  }
  return (
    <div
      role="alertdialog"
      aria-label={t("title")}
      className="space-y-3 rounded-xl border border-red-300 p-4"
    >
      <p className="text-sm">{t("warning")}</p>
      <div className="flex gap-3">
        <Button
          type="button"
          disabled={pending}
          className="bg-red-700 text-white hover:bg-red-800"
          onClick={() =>
            startTransition(async () => {
              setFailed(false);
              const r = await deleteAccount({ confirm: true });
              // الجلسة انتهت: تحميل كامل للصفحة الرئيسية
              if (r.ok) {
                router.replace("/");
                router.refresh();
              } else setFailed(true);
            })
          }
        >
          {pending ? t("deleting") : t("confirm")}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={() => setStep("idle")}
        >
          {t("cancel")}
        </Button>
      </div>
      {failed && (
        <p role="alert" className="text-sm text-red-700">
          {t("failed")}
        </p>
      )}
    </div>
  );
}
