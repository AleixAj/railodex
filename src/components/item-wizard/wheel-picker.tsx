"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronRight, Plus, X } from "lucide-react";
import { TRACTIONS, WHEEL_ARRANGEMENTS, type Traction } from "@/lib/catalog";
import { WheelDiagram } from "@/components/wheel-diagram";
import { useT } from "@/lib/i18n/client";

/**
 * Wheel arrangement field: a card showing the chosen arrangement and its drawing (or an
 * invitation to choose one). Clicking anywhere on it opens a window with the arrangements drawn as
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
        className={`press flex w-full cursor-pointer rounded-xl border bg-s3 text-left transition-colors ${
          value
            ? "flex-col overflow-hidden border-ln2 hover:border-fg3"
            : "items-center gap-3 border-dashed border-ln2 p-4 hover:border-amb sm:p-5"
        }`}
      >
        {value ? (
          <>
            {/* Header: the code and its Whyte/AAR equivalent, centred over the drawing.
                "Cambiar" sits at the right on wide screens and under the drawing on phones. */}
            <span className="relative flex items-center justify-center gap-3 px-4 pt-4 pb-3 sm:px-28">
              <span className="font-mono text-[30px] leading-none font-semibold">{value}</span>
              {current?.alt && current.alt !== value && (
                <span className="rounded-md border border-ln2 px-2.5 py-1 font-mono text-[18px] leading-none text-fg2">
                  {current.alt}
                </span>
              )}
              <span className="absolute top-1/2 right-5 hidden -translate-y-1/2 items-center gap-1 text-[16px] font-semibold text-ambtx sm:inline-flex">
                {t("Cambiar")}
                <ChevronRight className="h-4 w-4" />
              </span>
            </span>
            {/* The drawing right under it, centred on its own strip */}
            <span className="block border-t border-ln bg-s1 px-4 pt-2 pb-3">
              <WheelDiagram
                uic={value}
                traction={traction}
                label={t("Rodaje {uic}", { uic: value })}
                className="mx-auto block h-auto w-full max-w-[420px]"
              />
              <span className="mt-1 flex items-center justify-end gap-1 text-[16px] font-semibold text-ambtx sm:hidden">
                {t("Cambiar")}
                <ChevronRight className="h-4 w-4" />
              </span>
            </span>
          </>
        ) : (
          <>
            <span className="grid h-11 w-11 flex-none place-items-center rounded-full bg-amb2 text-ambtx">
              <Plus className="h-5 w-5" />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="text-[18px] font-semibold">{t("Elegir rodaje")}</span>
              <span className="text-[15px] text-fg3">{t("Verás cada rodaje dibujado para elegirlo")}</span>
            </span>
            <ChevronRight className="ml-auto h-5 w-5 flex-none text-fg3" />
          </>
        )}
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
