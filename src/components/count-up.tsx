"use client";

import { useEffect, useRef } from "react";
import { money, percent } from "@/lib/format";
import { useT } from "@/lib/i18n/client";
import { INTL_LOCALE, type Locale } from "@/lib/i18n/config";

/**
 * A figure that counts up from zero the first time it shows. The final value is in the
 * HTML from the start (so screen readers, printing and a failed script all get the real
 * number); the animation only rewrites the text while it runs.
 */
export function CountUp({ value, format = "int" }: { value: number; format?: "int" | "money" | "pct" }) {
  const { locale } = useT();
  const ref = useRef<HTMLSpanElement>(null);
  const text = show(value, format, locale);

  useEffect(() => {
    const el = ref.current;
    if (!el || value === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const duration = 1100;
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 4);
      // Money counts in whole euros until the end, so the cents don't flicker.
      const current = t < 1 ? Math.round(value * eased) : value;
      el.textContent = show(current, format, locale);
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      el.textContent = show(value, format, locale);
    };
  }, [value, format, locale]);

  return (
    <span ref={ref} className="tabular">
      {text}
    </span>
  );
}

function show(n: number, format: "int" | "money" | "pct", locale: Locale) {
  if (format === "money") return money(n, locale);
  if (format === "pct") return percent(n, locale);
  return new Intl.NumberFormat(INTL_LOCALE[locale]).format(n);
}
