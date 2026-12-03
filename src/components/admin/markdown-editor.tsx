"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Markdown } from "@/components/ui/markdown";
import { textareaClass } from "./field";

type Props = {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  describedBy?: string;
};

/** محرر Markdown ببديل كتابة/معاينة. المعاينة تمر عبر نفس عارض الموقع (معقَّم). */
export function MarkdownEditor({
  id,
  value,
  onChange,
  invalid,
  describedBy,
}: Props) {
  const t = useTranslations("AdminLearn.preview");
  const [mode, setMode] = useState<"write" | "preview">("write");
  const tab = (m: "write" | "preview") =>
    `rounded px-3 py-1 text-sm ${mode === m ? "bg-primary text-primary-foreground" : "hover:bg-muted"}`;
  return (
    <div className="space-y-2">
      <div role="tablist" className="flex gap-1">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "write"}
          className={tab("write")}
          onClick={() => setMode("write")}
        >
          {t("write")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "preview"}
          className={tab("preview")}
          onClick={() => setMode("preview")}
        >
          {t("preview")}
        </button>
      </div>
      {mode === "write" ? (
        <textarea
          id={id}
          rows={16}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          className={`${textareaClass} font-mono`}
        />
      ) : (
        <div
          data-testid="markdown-preview"
          className="border-border min-h-40 rounded-md border p-4"
        >
          {value.trim() ? (
            <Markdown>{value}</Markdown>
          ) : (
            <p className="text-muted-foreground text-sm">{t("empty")}</p>
          )}
        </div>
      )}
    </div>
  );
}
