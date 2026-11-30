"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useSession } from "next-auth/react";
import { Link, usePathname } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/server/actions/auth";

/**
 * عميل فقط: يقرأ الجلسة من /api/auth/session حتى لا تصبح كل الصفحات ديناميكية
 * (صفحات المنتجات يجب أن تبقى ثابتة مع ISR). الحماية الفعلية في الخادم دائماً.
 *
 * القائمة تُغلق بالنقر خارجها أو بـ Esc أو عند الانتقال لصفحة أخرى أو اختيار عنصر.
 */
export function AccountMenu() {
  const t = useTranslations("AccountMenu");
  const locale = useLocale();
  const pathname = usePathname();
  const { data: session, status } = useSession();
  // نخزّن المسار الذي فُتحت عنده القائمة: تغيّر المسار يعني إغلاقها دون حاجة لـ effect
  const [openAt, setOpenAt] = useState<string | null>(null);
  const open = openAt === pathname;
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node))
        setOpenAt(null);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenAt(null);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (status === "loading") return <div className="h-9 w-20" aria-hidden />;

  if (!session?.user) {
    return (
      <Button asChild size="sm" variant="outline">
        <Link href="/login">{t("login")}</Link>
      </Button>
    );
  }

  const close = () => setOpenAt(null);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpenAt(open ? null : pathname)}
        className="border-border flex h-9 cursor-pointer items-center rounded-md border px-3 text-sm"
      >
        {session.user.name ?? t("account")}
      </button>
      {open && (
        <div className="border-border bg-background absolute end-0 z-10 mt-2 w-48 rounded-md border p-1 shadow-md">
          <Link
            href="/account"
            onClick={close}
            className="hover:bg-muted block rounded px-3 py-2 text-sm"
          >
            {t("account")}
          </Link>
          {session.user.role === "ADMIN" && (
            <Link
              href="/admin"
              onClick={close}
              className="hover:bg-muted block rounded px-3 py-2 text-sm"
            >
              {t("admin")}
            </Link>
          )}
          <form action={signOutAction}>
            <input type="hidden" name="locale" value={locale} />
            <button
              type="submit"
              className="hover:bg-muted block w-full rounded px-3 py-2 text-start text-sm"
            >
              {t("logout")}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
