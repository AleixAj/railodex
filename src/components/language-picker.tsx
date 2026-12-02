"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { LOCALE_COOKIE, type Locale } from "@/lib/i18n/config";
import { useT } from "@/lib/i18n/client";

// Each option is written in its own language, so anyone can find theirs.
const OPTIONS: { id: Locale; label: string; name: string; aria: string }[] = [
  { id: "ca", label: "CA", name: "Català", aria: "Canviar la llengua a català" },
  { id: "es", label: "ES", name: "Español", aria: "Cambiar el idioma a español" },
  { id: "en", label: "EN", name: "English", aria: "Switch language to English" },
  { id: "fr", label: "FR", name: "Français", aria: "Passer la langue en français" },
];

function Flag({ id, size = 22 }: { id: Locale; size?: number }) {
  return <Image src={`/banderas/${id}.png`} alt="" width={size} height={size} className="flex-none" unoptimized />;
}

// Saved for a year; <html lang> is updated right away for screen readers.
function saveLocale(id: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${id}; path=/; max-age=31536000; samesite=lax`;
  document.documentElement.lang = id;
}

/**
 * The flags in the top bar. The choice is saved in a cookie (a year), so it holds
 * between visits and without an account; the server then renders every text in it.
 */
export function LanguagePicker() {
  const { locale } = useT();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  const choose = (id: Locale) => {
    setOpen(false);
    if (id === locale) return;
    saveLocale(id);
    start(() => router.refresh());
  };

  // The phone version is a single flag that opens the list; close it on an outside tap or Esc.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const pill = (active: boolean) =>
    `press flex items-center gap-1.5 rounded-full border font-bold tracking-wider transition-all ${
      active
        ? "border-amb bg-amb2 text-ambtx shadow-[0_0_14px_rgba(232,112,26,0.55)]"
        : "border-transparent text-fg3 hover:bg-s2 hover:text-fg"
    }`;
  const current = OPTIONS.find((o) => o.id === locale) ?? OPTIONS[1];

  return (
    <div ref={box} className={`relative flex-none ${pending ? "opacity-60" : ""}`}>
      {/* Wide screens: all the flags in a row, like the portfolio's switcher */}
      <div className="hidden items-center gap-1 rounded-full border border-ln2 bg-s1 p-1 md:flex" role="group">
        {OPTIONS.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => choose(o.id)}
            className={`${pill(o.id === locale)} px-1.5 py-1 text-[13px] 2xl:px-2.5`}
            aria-label={o.aria}
            aria-pressed={o.id === locale}
            title={o.name}
          >
            <Flag id={o.id} />
            <span className="hidden 2xl:inline">{o.label}</span>
          </button>
        ))}
      </div>

      {/* Phones: the current flag; tapping it opens the others */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="press flex h-12 w-12 items-center justify-center rounded-xl border border-ln2 bg-s1 hover:border-fg3 md:hidden"
        aria-label={`${current.name} · ${OPTIONS.map((o) => o.name).join(", ")}`}
        aria-expanded={open}
        aria-haspopup="true"
      >
        <Flag id={current.id} size={26} />
      </button>
      {open && (
        <div className="absolute right-0 top-[calc(100%+8px)] z-30 flex flex-col gap-1 rounded-2xl border border-ln2 bg-s1 p-1.5 shadow-[0_12px_30px_-10px_rgba(0,0,0,0.6)] md:hidden">
          {OPTIONS.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => choose(o.id)}
              className={`${pill(o.id === locale)} px-3 py-2 text-[15px]`}
              aria-label={o.aria}
              aria-pressed={o.id === locale}
            >
              <Flag id={o.id} size={24} />
              <span className="whitespace-nowrap">{o.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
