"use client";

import { useT } from "@/lib/i18n/client";
import { rackLetter, slotKey, type Warehouse } from "@/lib/warehouse";
import type { Cell } from "./scene";

/**
 * The storeroom seen from the front, one card per shelving unit: modules are columns
 * and shelves are rows (the lowest at the bottom). For phones, computers without 3D,
 * and anyone who prefers it.
 */
export function WarehousePlan({
  warehouse,
  cells,
  selected,
  searching,
  placing,
  onSelect,
}: {
  warehouse: Warehouse;
  cells: Record<string, Cell>;
  selected: string | null;
  searching: boolean;
  placing: boolean;
  onSelect: (key: string) => void;
}) {
  const t = useT();
  const { racks, bays, levels } = warehouse;

  return (
    <div className="flex flex-col gap-4 p-3 sm:p-4">
      {Array.from({ length: racks }, (_, r) => {
        const rack = r + 1;
        return (
          <section key={rack} aria-label={t("Estantería {x}", { x: rackLetter(rack) })}>
            <h3 className="mb-2 flex items-center gap-2 text-[17px] font-semibold">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amb2 font-mono text-ambtx">
                {rackLetter(rack)}
              </span>
              {t("Estantería {x}", { x: rackLetter(rack) })}
            </h3>
            <div className="overflow-x-auto">
              <div
                className="grid min-w-max gap-1 rounded-xl border border-ln bg-s3 p-1.5"
                style={{ gridTemplateColumns: `1.75rem repeat(${bays}, minmax(3.25rem, 1fr))` }}
              >
                {Array.from({ length: levels }, (_, l) => {
                  const level = levels - l;
                  return [
                    <span key={`l${level}`} className="flex items-center justify-center font-mono text-[14px] text-fg3">
                      {level}
                    </span>,
                    ...Array.from({ length: bays }, (_, b) => {
                      const key = slotKey({ rack, bay: b + 1, level });
                      const cell = cells[key];
                      const count = cell?.count ?? 0;
                      const matched = searching && (cell?.matches ?? 0) > 0;
                      const faded = searching && !matched;
                      const active = key === selected;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => onSelect(key)}
                          aria-pressed={active}
                          aria-label={`${t("Estantería {x}", { x: rackLetter(rack) })}, ${t("Módulo {n}", { n: b + 1 })}, ${t("Balda {n}", { n: level })}: ${t(count === 1 ? "{n} artículo" : "{n} artículos", { n: count })}`}
                          className={`press flex h-11 items-center justify-center rounded-lg border font-mono text-[16px] transition-colors ${
                            active
                              ? "border-amb bg-amb text-[#1a1714]"
                              : matched
                                ? "border-amb bg-amb2 font-semibold text-ambtx"
                                : count > 0
                                  ? "border-ln2 bg-s2 text-fg"
                                  : placing
                                    ? "border-dashed border-ln2 bg-s1 text-fg3 hover:border-amb"
                                    : "border-ln bg-s1 text-fg3 hover:border-fg3"
                          } ${faded ? "opacity-40" : ""}`}
                        >
                          {count > 0 ? count : ""}
                        </button>
                      );
                    }),
                  ];
                })}
                <span />
                {Array.from({ length: bays }, (_, b) => (
                  <span key={`b${b}`} className="text-center font-mono text-[14px] text-fg3">
                    {b + 1}
                  </span>
                ))}
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}
