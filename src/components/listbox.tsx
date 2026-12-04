"use client";

// Drop-down lists with the app's own look. The browser's <select> and <datalist> pop-ups
// can't be styled (and look different in every browser), so these draw their own list.
// Options are shown in alphabetical order (pass sort={false} for lists with a natural order,
// like a priority); anything marked `last` (like "Otro") goes at the end.
//
// They work both controlled (value + onChange) and inside a plain <form> (name + defaultValue):
// then a hidden input carries the value, and resetting the form puts the default back.

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Check, ChevronDown } from "lucide-react";
import { field } from "@/components/ui";

export type ListOption = { value: string; label: string; last?: boolean };

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

export function sortOptions(options: ListOption[]) {
  return [...options].sort((a, b) => Number(!!a.last) - Number(!!b.last) || collator.compare(a.label, b.label));
}

// Ignores case and accents, so "kuhn" finds "Kühn".
const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

export type ValueProps = {
  value?: string;
  defaultValue?: string;
  onChange?: (v: string) => void;
  /** Form field name: sends the value with the form. */
  name?: string;
};

/** Controlled when `value` is given; otherwise keeps its own value and follows form resets. */
export function useValue(
  { value, defaultValue = "", onChange }: ValueProps,
  wrap: React.RefObject<HTMLDivElement | null>,
) {
  const [own, setOwn] = useState(defaultValue);
  const controlled = value !== undefined;
  const latestDefault = useRef(defaultValue);
  useEffect(() => {
    latestDefault.current = defaultValue;
  });
  useEffect(() => {
    if (controlled) return;
    const form = wrap.current?.closest("form");
    if (!form) return;
    // React resets a form after its action runs; take the (possibly new) default then.
    const reset = () => setTimeout(() => setOwn(latestDefault.current));
    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  }, [controlled, wrap]);
  const current = controlled ? value : own;
  const set = (v: string) => {
    if (!controlled) setOwn(v);
    onChange?.(v);
  };
  return [current, set] as const;
}

/** Shared: open/close, which option is highlighted, closing on a click outside. */
function usePopup(count: number, wrap: React.RefObject<HTMLDivElement | null>) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open, wrap]);

  // Keep the highlighted option in view while moving with the arrow keys.
  useEffect(() => {
    if (open && active >= 0) list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const move = (delta: number) => {
    if (!count) return;
    setActive((a) => (a < 0 ? (delta > 0 ? 0 : count - 1) : (a + delta + count) % count));
  };

  return { open, setOpen, active, setActive, list, move };
}

/**
 * Opens a pop-up upwards when it wouldn't fit below its field (near the bottom of the
 * window or of a dialog), then scrolls just enough to show it whole. The pop-up starts
 * with `top-full mt-1.5`; this swaps those classes on the element itself after measuring.
 */
export function useFlipUp(popup: React.RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = popup.current;
    const anchor = el?.parentElement;
    if (!el || !anchor) return;
    const box = anchor.getBoundingClientRect();
    const clip = anchor.closest("dialog")?.getBoundingClientRect();
    const bottom = Math.min(window.innerHeight, clip?.bottom ?? Infinity);
    const top = Math.max(0, clip?.top ?? 0);
    const need = el.getBoundingClientRect().height + 8;
    if (bottom - box.bottom < need && box.top - top > bottom - box.bottom) {
      el.classList.remove("top-full", "mt-1.5");
      el.classList.add("bottom-full", "mb-1.5", "origin-bottom");
    }
    const frame = requestAnimationFrame(() => el.scrollIntoView({ block: "nearest" }));
    return () => cancelAnimationFrame(frame);
  }, [popup]);
}

/** A pop-up panel under its field that opens upwards when there's no room below. */
export function FlipPanel({ className = "", children, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  const ref = useRef<HTMLDivElement>(null);
  useFlipUp(ref);
  return (
    <div ref={ref} {...rest} className={`${className} top-full mt-1.5`}>
      {children}
    </div>
  );
}

function Popup({
  id,
  listRef,
  options,
  active,
  selected,
  onPick,
  onHover,
  empty,
  align,
}: {
  id: string;
  listRef: React.RefObject<HTMLUListElement | null>;
  options: ListOption[];
  active: number;
  selected: string;
  onPick: (o: ListOption) => void;
  onHover: (i: number) => void;
  empty?: string;
  align: "left" | "right";
}) {
  useFlipUp(listRef);
  return (
    <ul
      ref={listRef}
      id={id}
      role="listbox"
      className={`pop-in absolute z-40 max-h-72 w-max max-w-[min(340px,90vw)] min-w-full overflow-y-auto overscroll-contain rounded-xl border border-ln2 bg-s1 p-1.5 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.45)] ${
        align === "right" ? "right-0" : "left-0"
      } top-full mt-1.5`}
    >
      {options.length === 0 && empty && <li className="px-3 py-2.5 text-[16px] text-fg3">{empty}</li>}
      {options.map((o, i) => {
        const isSel = o.value === selected;
        return (
          <li
            key={o.value}
            id={`${id}-${i}`}
            role="option"
            aria-selected={isSel}
            // mousedown would take the focus away from the field before the click lands.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onPick(o)}
            onMouseMove={() => i !== active && onHover(i)}
            className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 text-[17px] ${
              i === active ? "bg-s2 text-fg" : "text-fg2"
            } ${isSel ? "font-semibold text-ambtx" : ""}`}
          >
            <span className="truncate">{o.label}</span>
            {isSel && <Check className="h-4 w-4 flex-none text-ambtx" />}
          </li>
        );
      })}
    </ul>
  );
}

/** Pick one value from a fixed list (replaces <select>). */
export function SelectBox({
  id,
  options,
  placeholder,
  mono,
  sort = true,
  align = "left",
  className = field,
  ariaLabel,
  ...valueProps
}: ValueProps & {
  id?: string;
  options: ListOption[];
  /** Label of the empty choice; leave out when a value is always required. */
  placeholder?: string;
  mono?: boolean;
  sort?: boolean;
  align?: "left" | "right";
  /** Classes for the closed field; defaults to the standard form field. */
  className?: string;
  ariaLabel?: string;
}) {
  const listId = useId();
  const all = useMemo(() => {
    const list = sort ? sortOptions(options) : options;
    return placeholder !== undefined ? [{ value: "", label: placeholder }, ...list] : list;
  }, [options, placeholder, sort]);
  const wrap = useRef<HTMLDivElement>(null);
  const { open, setOpen, active, setActive, list, move } = usePopup(all.length, wrap);
  const [value, setValue] = useValue(valueProps, wrap);
  const current = all.find((o) => o.value === value);

  const openList = () => {
    setActive(
      Math.max(
        0,
        all.findIndex((o) => o.value === value),
      ),
    );
    setOpen(true);
  };
  const pick = (o: ListOption) => {
    setValue(o.value);
    setOpen(false);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) openList();
      else move(e.key === "ArrowDown" ? 1 : -1);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (open && active >= 0) pick(all[active]);
      else openList();
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === "Tab") {
      setOpen(false);
    } else if (e.key.length === 1 && /\S/.test(e.key)) {
      // Typing a letter jumps to the first option that starts with it.
      const i = all.findIndex((o) => o.value !== "" && fold(o.label).startsWith(fold(e.key)));
      if (i >= 0) {
        if (!open) setOpen(true);
        setActive(i);
      }
    }
  };

  return (
    <div ref={wrap} className="relative">
      {valueProps.name && <input type="hidden" name={valueProps.name} value={value} />}
      <button
        id={id}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
        className={`${className} flex w-full cursor-pointer items-center justify-between gap-2 text-left ${open ? "border-amb" : ""}`}
      >
        <span className={`truncate ${value ? "" : "text-fg3"} ${mono && value ? "font-mono" : ""}`}>
          {current?.label ?? value}
        </span>
        <ChevronDown
          className={`h-5 w-5 flex-none text-fg3 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <Popup
          id={listId}
          listRef={list}
          options={all}
          active={active}
          selected={value}
          onPick={pick}
          onHover={setActive}
          align={align}
        />
      )}
    </div>
  );
}

/** Free text with suggestions (replaces <input list> + <datalist>). */
export function ComboBox({
  id,
  options,
  placeholder,
  empty,
  ...valueProps
}: ValueProps & {
  id?: string;
  options: ListOption[];
  placeholder?: string;
  /** Shown when nothing matches what's been typed. */
  empty?: string;
}) {
  const listId = useId();
  const sorted = useMemo(() => sortOptions(options), [options]);
  // Only filter once they start typing: opening the list on a filled field shows everything.
  const [typed, setTyped] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const [value, setValue] = useValue(valueProps, wrap);
  const shown = useMemo(
    () => (typed && value.trim() ? sorted.filter((o) => fold(o.label).includes(fold(value.trim()))) : sorted),
    [sorted, typed, value],
  );
  const { open, setOpen, active, setActive, list, move } = usePopup(shown.length, wrap);

  const openList = () => {
    setTyped(false);
    setActive(-1);
    setOpen(true);
  };
  const pick = (o: ListOption) => {
    setValue(o.label);
    setOpen(false);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) openList();
      else move(e.key === "ArrowDown" ? 1 : -1);
    } else if (e.key === "Enter" && open && active >= 0 && shown[active]) {
      e.preventDefault();
      pick(shown[active]);
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      setOpen(false);
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  return (
    <div ref={wrap} className="relative">
      <input
        id={id}
        name={valueProps.name}
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
        className={`${field} pr-11`}
        value={value}
        placeholder={placeholder}
        onChange={(e) => {
          setValue(e.target.value);
          setTyped(true);
          setActive(-1);
          setOpen(true);
        }}
        onClick={() => !open && openList()}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-hidden
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => (open ? setOpen(false) : openList())}
        className="absolute top-0 right-0 flex h-12 w-11 items-center justify-center text-fg3 hover:text-fg"
      >
        <ChevronDown className={`h-5 w-5 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (shown.length > 0 || empty) && (
        <Popup
          id={listId}
          listRef={list}
          options={shown}
          active={active}
          selected={value}
          onPick={pick}
          onHover={setActive}
          empty={empty}
          align="left"
        />
      )}
    </div>
  );
}
