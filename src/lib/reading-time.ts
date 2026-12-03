const WORDS_PER_MINUTE = 200;

/** يزيل رموز Markdown الشائعة ويعدّ الكلمات ليقدّر دقائق القراءة (≥ 1). */
export function readingMinutes(markdown: string): number {
  const text = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[`*_>#~\[\]()!|-]/g, " ");
  const words = text.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}

export type TocItem = { id: string; text: string; level: 2 | 3 };

/** معرّف عنوان ثابت (يدعم العربية). يجب أن يطابق ما يولّده عارض Markdown. */
export function headingId(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, "-");
}

/** فهرس المحتويات من عناوين ## و ### (خارج كتل الشيفرة). */
export function extractToc(markdown: string): TocItem[] {
  const items: TocItem[] = [];
  const seen = new Map<string, number>();
  let inCode = false;
  for (const line of markdown.split("\n")) {
    if (line.trim().startsWith("```")) inCode = !inCode;
    if (inCode) continue;
    const m = /^(#{2,3})\s+(.+?)\s*#*\s*$/.exec(line);
    if (!m) continue;
    const [, hashes = "", raw = ""] = m;
    const text = raw.replace(/[`*_]/g, "");
    const base = headingId(text) || "section";
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    items.push({
      id: n ? `${base}-${n}` : base,
      text,
      level: hashes.length as 2 | 3,
    });
  }
  return items;
}
