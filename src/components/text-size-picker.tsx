"use client";

import { useSyncExternalStore } from "react";
import type { TextSize } from "@/lib/text-size";
import { useT } from "@/lib/i18n/client";
import { msg } from "@/lib/i18n/translate";

const SIZES: { id: TextSize; label: string; sample: string }[] = [
  { id: "pequena", label: msg("Pequeña"), sample: "text-[15px]" },
  { id: "normal", label: msg("Normal"), sample: "text-[18px]" },
  { id: "grande", label: msg("Grande"), sample: "text-[22px]" },
  { id: "muy-grande", label: msg("Muy grande"), sample: "text-[26px]" },
];

// Same idea as the theme toggle: <html data-text> is the source of truth and the
// cookie only lets the server render the right size on the next visit.
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-text"] });
  return () => observer.disconnect();
}

export function TextSizePicker({ initial }: { initial: TextSize }) {
  const t = useT();
  const size = useSyncExternalStore(
    subscribe,
    () => (document.documentElement.dataset.text as TextSize | undefined) ?? "normal",
    () => initial,
  );

  return (
    <div role="radiogroup" aria-label={t("Tamaño de letra")} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {SIZES.map((s) => {
        const on = size === s.id;
        return (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => applyTextSize(s.id)}
            className={`press flex min-h-[88px] flex-col items-center justify-center gap-1 rounded-xl border-2 px-4 py-3 ${
              on ? "border-amb bg-amb2 text-fg" : "border-ln2 bg-s1 text-fg2 hover:border-fg3 hover:text-fg"
            }`}
          >
            <span className={`font-display font-bold leading-none ${s.sample}`} aria-hidden>
              Aa
            </span>
            <span className="text-[17px] font-semibold">{t(s.label)}</span>
          </button>
        );
      })}
    </div>
  );
}

function applyTextSize(next: TextSize) {
  document.documentElement.dataset.text = next;
  document.cookie = `text=${next}; path=/; max-age=31536000; samesite=lax`;
}
