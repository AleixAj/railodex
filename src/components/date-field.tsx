"use client";

// Date picker with the app's own look. The browser's calendar pop-up for <input type="date">
// can't be styled, so this draws its own: a month grid, month and year lists to jump far
// back (purchase dates can be decades old), and Hoy / Borrar.
// Value is always YYYY-MM-DD, like the native input, so the server code doesn't change.
// Works controlled (value + onChange) or inside a form (name + defaultValue), like SelectBox.

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { field } from "@/components/ui";
import { FlipPanel, SelectBox, useValue, type ValueProps } from "@/components/listbox";
import { todayISO } from "@/lib/dates";
import { useT } from "@/lib/i18n/client";

type YMD = { y: number; m: number; d: number }; // m is 0-11

const parse = (iso: string): YMD | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null;
};
const iso = ({ y, m, d }: YMD) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
// Calendar maths in UTC so the computer's time zone can't shift a day.
const utc = ({ y, m, d }: YMD) => new Date(Date.UTC(y, m, d));
const fromDate = (dt: Date): YMD => ({ y: dt.getUTCFullYear(), m: dt.getUTCMonth(), d: dt.getUTCDate() });
const addDays = (v: YMD, n: number) => fromDate(new Date(utc(v).getTime() + n * 86400000));
const addMonths = (v: YMD, n: number) => {
  const first = new Date(Date.UTC(v.y, v.m + n, 1));
  const last = new Date(Date.UTC(v.y, v.m + n + 1, 0)).getUTCDate();
  return { y: first.getUTCFullYear(), m: first.getUTCMonth(), d: Math.min(v.d, last) };
};

export function DateField({
  id,
  clearable = true,
  ...valueProps
}: ValueProps & {
  id?: string;
  /** Show "Borrar" (leave off for dates that must always have a value). */
  clearable?: boolean;
}) {
  const t = useT();
  const gridId = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const grid = useRef<HTMLTableElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [value, setValue] = useValue(valueProps, wrap);
  const [open, setOpen] = useState(false);
  const today = parse(todayISO())!;
  const selected = parse(value);
  // The day with keyboard focus; its month is the one shown.
  const [focus, setFocus] = useState<YMD>(selected ?? today);
  const [focusDay, setFocusDay] = useState(false);

  const fmt = useMemo(() => new Intl.DateTimeFormat(t.intl, { dateStyle: "long", timeZone: "UTC" }), [t.intl]);
  const months = useMemo(() => {
    const f = new Intl.DateTimeFormat(t.intl, { month: "long", timeZone: "UTC" });
    return Array.from({ length: 12 }, (_, m) => {
      const s = f.format(new Date(Date.UTC(2024, m, 1)));
      return s[0].toUpperCase() + s.slice(1);
    });
  }, [t.intl]);
  const weekdays = useMemo(() => {
    const f = new Intl.DateTimeFormat(t.intl, { weekday: "short", timeZone: "UTC" });
    // 2024-01-01 was a Monday; weeks start on Monday in every language the app has.
    return Array.from({ length: 7 }, (_, i) => f.format(new Date(Date.UTC(2024, 0, 1 + i))).replace(".", ""));
  }, [t.intl]);
  const years = useMemo(() => {
    const list = [];
    for (let y = today.y + 3; y >= 1900; y--) list.push({ value: String(y), label: String(y) });
    return list;
  }, [today.y]);

  const show = () => {
    setFocus(selected ?? today);
    setFocusDay(true);
    setOpen(true);
  };
  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) trigger.current?.focus();
  };
  const pick = (v: YMD) => {
    setValue(iso(v));
    close();
  };

  // Close on a click outside.
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", down);
    return () => document.removeEventListener("pointerdown", down);
  }, [open]);

  // Move the real focus onto the focused day when navigating with the keyboard.
  useEffect(() => {
    if (open && focusDay) grid.current?.querySelector<HTMLButtonElement>('button[tabindex="0"]')?.focus();
  }, [open, focusDay, focus]);

  const onGridKey = (e: KeyboardEvent) => {
    const moves: Record<string, () => YMD> = {
      ArrowLeft: () => addDays(focus, -1),
      ArrowRight: () => addDays(focus, 1),
      ArrowUp: () => addDays(focus, -7),
      ArrowDown: () => addDays(focus, 7),
      PageUp: () => addMonths(focus, e.shiftKey ? -12 : -1),
      PageDown: () => addMonths(focus, e.shiftKey ? 12 : 1),
      Home: () => addDays(focus, -((utc(focus).getUTCDay() + 6) % 7)),
      End: () => addDays(focus, 6 - ((utc(focus).getUTCDay() + 6) % 7)),
    };
    if (moves[e.key]) {
      e.preventDefault();
      setFocusDay(true);
      setFocus(moves[e.key]());
    }
  };

  // The 6×7 grid for the month being shown, starting on Monday.
  const first = { y: focus.y, m: focus.m, d: 1 };
  const lead = (utc(first).getUTCDay() + 6) % 7;
  const cells = Array.from({ length: 42 }, (_, i) => addDays(first, i - lead));
  const rows = Array.from({ length: 6 }, (_, r) => cells.slice(r * 7, r * 7 + 7)).filter((row) =>
    row.some((c) => c.m === focus.m),
  );
  const same = (a: YMD | null, b: YMD) => !!a && a.y === b.y && a.m === b.m && a.d === b.d;

  return (
    <div
      ref={wrap}
      className="relative"
      onKeyDown={(e) => {
        if (e.key === "Escape" && open && !e.defaultPrevented) {
          e.preventDefault();
          e.stopPropagation(); // don't also close a dialog this sits in
          close();
        }
      }}
    >
      {valueProps.name && <input type="hidden" name={valueProps.name} value={value} />}
      <button
        ref={trigger}
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? close(false) : show())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !open) {
            e.preventDefault();
            show();
          }
        }}
        className={`${field} flex cursor-pointer items-center justify-between gap-2 text-left ${open ? "border-amb" : ""}`}
      >
        <span className={`truncate ${selected ? "" : "text-fg3"}`}>
          {selected ? fmt.format(utc(selected)) : t("Sin fecha")}
        </span>
        <CalendarDays className="h-5 w-5 flex-none text-fg3" />
      </button>

      {open && (
        <FlipPanel
          role="dialog"
          aria-label={t("Elegir fecha")}
          className="pop-in absolute left-0 z-40 w-[min(340px,calc(100vw-32px))] rounded-xl border border-ln2 bg-s1 p-3 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.45)]"
        >
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setFocusDay(false);
                setFocus(addMonths(focus, -1));
              }}
              aria-label={t("Mes anterior")}
              className="flex h-10 w-10 flex-none items-center justify-center rounded-lg text-fg2 hover:bg-s2 hover:text-fg"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <div className="grid min-w-0 flex-1 grid-cols-[1fr_auto] gap-1.5">
              <SelectBox
                ariaLabel={t("Mes")}
                value={String(focus.m)}
                sort={false}
                onChange={(v) => {
                  setFocusDay(false);
                  setFocus(addMonths({ ...focus, d: Math.min(focus.d, 28) }, Number(v) - focus.m));
                }}
                className="h-10 rounded-lg border border-transparent px-2 text-[16px] font-semibold hover:border-ln2 hover:bg-s2 focus:border-amb focus:outline-none"
                options={months.map((label, m) => ({ value: String(m), label }))}
              />
              <SelectBox
                ariaLabel={t("Año")}
                value={String(focus.y)}
                sort={false}
                align="right"
                onChange={(v) => {
                  setFocusDay(false);
                  setFocus(addMonths(focus, (Number(v) - focus.y) * 12));
                }}
                className="h-10 rounded-lg border border-transparent px-2 font-mono text-[16px] font-semibold hover:border-ln2 hover:bg-s2 focus:border-amb focus:outline-none"
                options={years}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setFocusDay(false);
                setFocus(addMonths(focus, 1));
              }}
              aria-label={t("Mes siguiente")}
              className="flex h-10 w-10 flex-none items-center justify-center rounded-lg text-fg2 hover:bg-s2 hover:text-fg"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          <table ref={grid} id={gridId} role="grid" className="mt-2 w-full border-collapse" onKeyDown={onGridKey}>
            <thead>
              <tr>
                {weekdays.map((w) => (
                  <th key={w} scope="col" className="pb-1 text-center text-[13px] font-medium text-fg3 uppercase">
                    {w}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, r) => (
                <tr key={r}>
                  {row.map((c) => {
                    const inMonth = c.m === focus.m;
                    const isSel = same(selected, c);
                    const isToday = same(today, c);
                    const isFocus = same(focus, c);
                    return (
                      <td key={iso(c)} role="gridcell" aria-selected={isSel} className="p-0.5 text-center">
                        {inMonth ? (
                          <button
                            type="button"
                            tabIndex={isFocus ? 0 : -1}
                            aria-current={isToday ? "date" : undefined}
                            aria-label={fmt.format(utc(c))}
                            onClick={() => pick(c)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                pick(c);
                              }
                            }}
                            className={`press h-10 w-full rounded-lg font-mono text-[16px] ${
                              isSel
                                ? "bg-amb font-semibold text-[#1a1714]"
                                : isToday
                                  ? "text-ambtx shadow-[inset_0_0_0_1.5px_var(--amb)] hover:bg-amb2"
                                  : "text-fg2 hover:bg-s2 hover:text-fg"
                            }`}
                          >
                            {c.d}
                          </button>
                        ) : (
                          <span aria-hidden className="block h-10" />
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-2 flex justify-between gap-2 border-t border-ln pt-2">
            <button
              type="button"
              onClick={() => pick(today)}
              className="h-10 rounded-lg px-3 text-[16px] font-medium text-ambtx hover:bg-amb2"
            >
              {t("Hoy")}
            </button>
            {clearable && value && (
              <button
                type="button"
                onClick={() => {
                  setValue("");
                  close();
                }}
                className="h-10 rounded-lg px-3 text-[16px] font-medium text-fg2 hover:bg-s2 hover:text-fg"
              >
                {t("Borrar")}
              </button>
            )}
          </div>
        </FlipPanel>
      )}
    </div>
  );
}
