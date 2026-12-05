// The 3D storeroom: identical shelving units (racks) side by side, each one split
// into modules (bays) with shelves (levels). A piece sits on one shelf.
// The table and the shelf_* columns are in the almacen_3d migration.

import type { Kind } from "./catalog";
import { joinLocation, splitLocation } from "./locations";
import type { T } from "./i18n/translate";

/** Same maximums as the database checks (almacen_3d migration). */
export const WAREHOUSE_MAX = { racks: 12, bays: 12, levels: 8 } as const;
export const WAREHOUSE_DEFAULT = { racks: 3, bays: 4, levels: 4 } as const;

export type Warehouse = { name: string; racks: number; bays: number; levels: number };

/** One shelf: rack 1 = A, bay and level start at 1 (level 1 is the lowest). */
export type Slot = { rack: number; bay: number; level: number };

/** What the storeroom page needs from each piece. */
export type ShelfItem = {
  id: string;
  name: string;
  kind: Kind;
  scale: string;
  manufacturer: string;
  catalog_ref: string | null;
  location: string | null;
  cover: string | null;
  slot: Slot | null;
};

export const rackLetter = (rack: number) => String.fromCharCode(64 + rack);

/** Short code used in URLs and on screen: "A-3-2". */
export const slotKey = (s: Slot) => `${rackLetter(s.rack)}-${s.bay}-${s.level}`;

export function parseSlot(key: string | null | undefined): Slot | null {
  const m = /^([A-L])-(\d{1,2})-(\d)$/i.exec(key ?? "");
  if (!m) return null;
  return { rack: m[1].toUpperCase().charCodeAt(0) - 64, bay: Number(m[2]), level: Number(m[3]) };
}

export const sameSlot = (a: Slot | null, b: Slot | null) =>
  !!a && !!b && a.rack === b.rack && a.bay === b.bay && a.level === b.level;

export function fits(s: Slot, w: Warehouse) {
  return s.rack >= 1 && s.rack <= w.racks && s.bay >= 1 && s.bay <= w.bays && s.level >= 1 && s.level <= w.levels;
}

/** The three parts of a shelf name, translated: "Estantería A", "Módulo 3", "Balda 2". */
export function slotParts(s: Slot, t: T) {
  return [
    t("Estantería {x}", { x: rackLetter(s.rack) }),
    t("Módulo {n}", { n: s.bay }),
    t("Balda {n}", { n: s.level }),
  ];
}

/** The location text written in the piece, so Ubicaciones and the labels keep working. */
export function slotLocation(name: string, s: Slot, t: T) {
  return joinLocation([...splitLocation(name), ...slotParts(s, t)]);
}

/** A row from Supabase (shelf_rack...) to a Slot, or null when it's not on a shelf. */
export function rowSlot(row: { shelf_rack: number | null; shelf_bay: number | null; shelf_level: number | null }) {
  return row.shelf_rack && row.shelf_bay && row.shelf_level
    ? { rack: row.shelf_rack, bay: row.shelf_bay, level: row.shelf_level }
    : null;
}

/** Search used by the storeroom: name, maker, catalogue number or the shelf code. */
export function matchesSearch(item: ShelfItem, query: string) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = normalize(
    [item.name, item.manufacturer, item.catalog_ref ?? "", item.slot ? slotKey(item.slot) : ""].join(" "),
  );
  return words.every((w) => haystack.includes(w));
}

const normalize = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
