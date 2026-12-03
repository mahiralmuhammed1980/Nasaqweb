/**
 * رابط صورة مسموح: مسار محلي، أو https من أصل R2 العام المضبوط فقط.
 * (next/image لا يحمّل غير ذلك، فرابط من مضيف آخر كان يكسر الصفحة؛ ولا data: ولا javascript:)
 */
export function isAllowedImageUrl(
  value: string,
  r2PublicUrl: string | undefined = process.env.NEXT_PUBLIC_R2_PUBLIC_URL,
): boolean {
  if (value.startsWith("/") && !value.startsWith("//") && !value.includes("\\"))
    return true;
  if (!r2PublicUrl) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" && url.origin === new URL(r2PublicUrl).origin
    );
  } catch {
    return false;
  }
}
