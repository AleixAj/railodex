"use client";

import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, X } from "lucide-react";
import { TRACTIONS, WHEEL_ARRANGEMENTS, type Traction } from "@/lib/catalog";
import { WheelDiagram } from "@/components/wheel-diagram";
import { field } from "@/components/ui";
import { useT } from "@/lib/i18n/client";

/**
 * Wheel arrangement field: a button that opens a window with the arrangements drawn as
 * locomotives, so they can be picked by their look instead of by their code. With a traction
 * chosen only its arrangements show; without one, all of them, grouped by traction.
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
  // The drawings are only mounted while the window is open (there can be 30 of them)
  const [open, setOpen] = useState(false);
  const sections = TRACTIONS.filter((tr) => !traction || tr.id === traction);
  const current = traction ? WHEEL_ARRANGEMENTS[traction].find((w) => w.uic === value) : undefined;
  const pick = (v: string | undefined, tr: Traction | null) => {
    onChange(v, tr);
    dialog.current?.close();
  };

  // On opening, bring the chosen arrangement into view and focus it (or the first one)
  useEffect(() => {
    if (!open) return;
    const panel = dialog.current;
    const target =
      panel?.querySelector<HTMLButtonElement>('[aria-pressed="true"]') ??
      panel?.querySelector<HTMLButtonElement>("[aria-pressed]");
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: "center" });
  }, [open]);

  return (
    <>
      <button
        id={id}
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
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
        className="m-auto max-h-[90dvh] w-[min(960px,calc(100%-24px))] overflow-y-auto rounded-xl border border-ln2 bg-s1 p-0 text-fg backdrop:bg-black/70"
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-ln bg-s1 px-5 py-4 sm:px-6">
          <div>
            <h2 id={`${id}-title`} className="font-display text-2xl font-bold">
              {t("Elige el rodaje")}
            </h2>
            <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[15px] text-fg3">
              <span className="flex items-center gap-1.5">
                <i className="h-2.5 w-2.5 rounded-full bg-amb" />
                {t("Eje motor")}
              </span>
              <span className="flex items-center gap-1.5">
                <i className="h-2.5 w-2.5 rounded-full border border-fg3" />
                {t("Eje portante")}
              </span>
            </p>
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

        <div className="flex flex-col gap-6 p-5 sm:p-6">
          {open &&
            sections.map((sec) => (
              <section key={sec.id} aria-labelledby={traction ? undefined : `${id}-${sec.id}`}>
                {!traction && (
                  <h3 id={`${id}-${sec.id}`} className="mb-3 font-display text-xl font-bold">
                    {t(sec.label)}
                  </h3>
                )}
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {WHEEL_ARRANGEMENTS[sec.id].map((w) => {
                    const on = w.uic === value && (!traction || traction === sec.id);
                    return (
                      <button
                        key={w.uic}
                        type="button"
                        onClick={() => pick(w.uic, sec.id)}
                        aria-pressed={on}
                        className={`press flex flex-col rounded-xl border p-3 text-left ${on ? "border-amb bg-amb2" : "border-ln2 bg-s3 hover:border-fg3"}`}
                      >
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="font-mono text-[18px] font-semibold">{w.uic}</span>
                          {w.alt && w.alt !== w.uic && <span className="font-mono text-[15px] text-fg3">{w.alt}</span>}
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
          <div className="border-t border-ln px-5 py-4 sm:px-6">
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
