"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, X } from "lucide-react";
import { TRACTIONS, WHEEL_ARRANGEMENTS, type Traction } from "@/lib/catalog";
import { WheelDiagram } from "@/components/wheel-diagram";
import { field } from "@/components/ui";
import { useT } from "@/lib/i18n/client";

/**
 * Wheel arrangement field: a button that opens a window with the arrangements drawn as
 * locomotives, so they can be picked by their look instead of by their code. It opens on the
 * chosen traction (or on all of them, grouped, if there is none), and tabs at the top switch
 * traction without leaving the window. Picking one sets the traction it belongs to.
 */
export function WheelPicker({
  id: idProp,
  traction,
  value,
  onChange,
}: {
  id?: string;
  traction: Traction | null;
  value?: string;
  onChange: (v: string | undefined, traction: Traction | null) => void;
}) {
  const t = useT();
  const autoId = useId();
  const id = idProp ?? autoId;
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  // The drawings are only mounted while the window is open (there can be 30 of them)
  const [open, setOpen] = useState(false);
  // Which traction the window is showing; "all" groups every one
  const [view, setView] = useState<Traction | "all">("all");
  const sections = TRACTIONS.filter((tr) => view === "all" || tr.id === view);
  const tabs: { id: Traction | "all"; label: string }[] = [{ id: "all", label: "Todos" }, ...TRACTIONS];
  const current = traction ? WHEEL_ARRANGEMENTS[traction].find((w) => w.uic === value) : undefined;
  const pick = (v: string | undefined, tr: Traction | null) => {
    onChange(v, tr);
    dialog.current?.close();
  };

  // Switching tab: show the chosen arrangement if it is in this tab, otherwise start at the top.
  // Focus stays on the tab, so arrow and Tab keys keep working from there.
  useEffect(() => {
    if (!open) return;
    const chosen = list.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    if (chosen) chosen.scrollIntoView({ block: "center" });
    else list.current?.scrollTo({ top: 0 });
  }, [open, view]);

  // On opening, focus the chosen arrangement (or the first one)
  useEffect(() => {
    if (!open) return;
    const panel = dialog.current;
    const target =
      panel?.querySelector<HTMLButtonElement>('[aria-pressed="true"]') ??
      panel?.querySelector<HTMLButtonElement>("[aria-pressed]");
    target?.focus({ preventScroll: true });
  }, [open]);

  return (
    <>
      <button
        id={id}
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          setView(traction ?? "all");
          setOpen(true);
          dialog.current?.showModal();
        }}
        className={`${field} flex w-full cursor-pointer items-center justify-between gap-2 text-left`}
      >
        <span className={value ? "font-mono" : "text-fg3"}>
          {value ? (current?.alt && current.alt !== value ? `${value}  ·  ${current.alt}` : value) : t("Elegir rodaje")}
        </span>
        <ChevronDown className="h-5 w-5 flex-none text-fg3" />
      </button>

      <dialog
        ref={dialog}
        aria-labelledby={`${id}-title`}
        onClose={() => setOpen(false)}
        // Click on the dark backdrop (outside the panel) closes it
        onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
        // Always the same size, whichever tab is showing, so nothing jumps when switching:
        // only the list in the middle scrolls.
        className="m-auto h-[min(860px,92dvh)] w-[min(960px,calc(100%-16px))] sm:w-[min(960px,calc(100%-24px))] flex-col overflow-hidden rounded-xl border border-ln2 bg-s1 p-0 text-fg backdrop:bg-black/70 open:flex"
      >
        <div className="flex flex-none items-start justify-between gap-4 border-b border-ln px-4 py-3 sm:px-6 sm:py-4">
          <div>
            <h2 id={`${id}-title`} className="font-display text-xl font-bold sm:text-2xl">
              {t("Elige el rodaje")}
            </h2>
            <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[14px] text-fg3 sm:text-[15px]">
              <span className="flex items-center gap-1.5">
                <i className="h-2.5 w-2.5 rounded-full bg-amb" />
                {t("Eje motor")}
              </span>
              <span className="flex items-center gap-1.5">
                <i className="h-2.5 w-2.5 rounded-full border border-fg3" />
                {t("Eje portante")}
              </span>
            </p>
            <div role="radiogroup" aria-label={t("Tracción")} className="mt-2 flex flex-wrap gap-1.5 sm:mt-3 sm:gap-2">
              {tabs.map((tab) => {
                const on = view === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setView(tab.id)}
                    className={`press h-9 rounded-full border px-3 text-[15px] sm:h-10 sm:px-3.5 sm:text-[17px] ${
                      on ? "border-amb bg-amb2 text-ambtx" : "border-ln2 bg-s3 text-fg2 hover:border-fg3 hover:text-fg"
                    }`}
                  >
                    {t(tab.label)}
                  </button>
                );
              })}
            </div>
          </div>
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            aria-label={t("Cerrar")}
            className="press -mr-2 rounded-lg p-2 text-fg2 hover:bg-s2"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <div ref={list} className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-3 sm:gap-6 sm:p-6">
          {open &&
            sections.map((sec) => (
              <section key={sec.id} aria-labelledby={view === "all" ? `${id}-${sec.id}` : undefined}>
                {view === "all" && (
                  <h3 id={`${id}-${sec.id}`} className="mb-2 font-display text-lg font-bold sm:mb-3 sm:text-xl">
                    {t(sec.label)}
                  </h3>
                )}
                <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-3">
                  {WHEEL_ARRANGEMENTS[sec.id].map((w) => {
                    const on = w.uic === value && (!traction || traction === sec.id);
                    return (
                      <button
                        key={w.uic}
                        type="button"
                        onClick={() => pick(w.uic, sec.id)}
                        aria-pressed={on}
                        className={`press flex flex-col rounded-lg border p-2 text-left sm:rounded-xl sm:p-3 ${on ? "border-amb bg-amb2" : "border-ln2 bg-s3 hover:border-fg3"}`}
                      >
                        <span className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between sm:gap-2">
                          <span className="font-mono text-[15px] font-semibold sm:text-[18px]">{w.uic}</span>
                          {/* Always takes its line, even empty, so every drawing in a row lines up */}
                          <span className="font-mono text-[13px] text-fg3 sm:text-[15px]">
                            {w.alt && w.alt !== w.uic ? w.alt : "\u00a0"}
                          </span>
                        </span>
                        <WheelDiagram uic={w.uic} traction={sec.id} label={t("Rodaje {uic}", { uic: w.uic })} />
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
        </div>

        {value && (
          <div className="flex-none border-t border-ln px-4 py-3 sm:px-6 sm:py-4">
            <button
              type="button"
              onClick={() => pick(undefined, traction)}
              className="press text-fg2 underline hover:text-fg"
            >
              {t("Quitar el rodaje")}
            </button>
          </div>
        )}
      </dialog>
    </>
  );
}
