"use client";

import { useEffect, useRef } from "react";
import { money } from "@/lib/format";

/**
 * A figure that counts up from zero the first time it shows. The final value is in the
 * HTML from the start (so screen readers, printing and a failed script all get the real
 * number); the animation only rewrites the text while it runs.
 */
export function CountUp({ value, format = "int" }: { value: number; format?: "int" | "money" | "pct" }) {
  const ref = useRef<HTMLSpanElement>(null);
  const text = show(value, format);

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
      el.textContent = show(current, format);
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      el.textContent = show(value, format);
    };
  }, [value, format]);

  return (
    <span ref={ref} className="tabular">
      {text}
    </span>
  );
}

function show(n: number, format: "int" | "money" | "pct") {
  if (format === "money") return money(n);
  if (format === "pct") return `${n} %`;
  return new Intl.NumberFormat("es-ES").format(n);
}
