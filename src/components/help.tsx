"use client";

import { useId, useState } from "react";
import { CircleHelp } from "lucide-react";
import { useT } from "@/lib/i18n/client";

/**
 * A field label with a "¿Qué es?" button that opens a short explanation underneath.
 * Inline rather than a hover tooltip: it works with a finger, stays put while
 * reading, and text size changes don't push it off screen.
 */
export function HelpLabel({
  children,
  htmlFor,
  hint,
  help,
}: {
  children: React.ReactNode;
  htmlFor?: string;
  hint?: string;
  help: string;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    // The negative margin and the container query keep this row as tall as a plain <Label>,
    // so fields side by side line up: in a narrow column the button shows only its icon.
    <div className="@container mb-1.5">
      <div className="flex flex-wrap items-center gap-x-2">
        <label htmlFor={htmlFor} className="flex items-baseline gap-2 text-[17px] font-medium text-fg2">
          {children}
          {hint && <span className="font-mono text-[14px] font-normal text-fg3">{t(hint)}</span>}
        </label>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={id}
          className="-my-2 inline-flex min-h-9 items-center gap-1 rounded-lg px-1.5 text-[16px] text-ambtx hover:bg-s2"
        >
          <CircleHelp className="h-[18px] w-[18px]" />{" "}
          <span className="sr-only @[340px]:not-sr-only">{open ? t("Cerrar") : t("¿Qué es?")}</span>
        </button>
      </div>
      {open && (
        <p
          id={id}
          className="appear mt-1 rounded-xl border border-ln bg-s3 px-3.5 py-2.5 text-[16px] leading-relaxed text-fg2"
        >
          {t(help)}
        </p>
      )}
    </div>
  );
}
