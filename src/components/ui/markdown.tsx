import type { ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import { headingId } from "@/lib/reading-time";

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (node && typeof node === "object" && "props" in node)
    return textOf((node as { props: { children?: ReactNode } }).props.children);
  return "";
}

/**
 * يعرض Markdown قادماً من لوحة التحكم بعد تعقيمه (rehype-sanitize بالمخطط الافتراضي).
 * لا نستخدم rehype-raw فلا يمر HTML خام أصلاً.
 * withHeadingIds: يضيف id لعناوين h2/h3 (نفس ترقيم extractToc) لفهرس المحتويات.
 */
export function Markdown({
  children,
  withHeadingIds = false,
}: {
  children: string;
  withHeadingIds?: boolean;
}) {
  const seen = new Map<string, number>();
  function Heading({
    tag: Tag,
    children: content,
  }: {
    tag: "h2" | "h3";
    children?: ReactNode;
  }) {
    const base = headingId(textOf(content)) || "section";
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    return <Tag id={n ? `${base}-${n}` : base}>{content}</Tag>;
  }
  return (
    <div className="[&_a]:text-primary space-y-4 leading-7 [&_a]:underline [&_h2]:mt-6 [&_h2]:text-2xl [&_h2]:font-bold [&_h3]:mt-4 [&_h3]:text-xl [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:ps-6 [&_ul]:list-disc [&_ul]:ps-6">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSanitize]}
        components={
          withHeadingIds
            ? {
                h2: ({ children: c }) => <Heading tag="h2">{c}</Heading>,
                h3: ({ children: c }) => <Heading tag="h3">{c}</Heading>,
              }
            : undefined
        }
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
