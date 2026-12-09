import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildItemRow, type ItemPayload } from "@/lib/item-row";
import { TIME_ZONE, todayISO } from "@/lib/dates";
import pieces from "./pieces.json";
import wishes from "./wishes.json";
import compositions from "./compositions.json";
import events from "./events.json";
import { makeT } from "@/lib/i18n/translate";
import { slotLocation, type Slot } from "@/lib/warehouse";

type DemoPiece = { slug: string; photo?: { extra?: unknown[] }; item: ItemPayload };

/**
 * Fills a fresh demo account with the example collection: pieces with their photos,
 * maintenance history, a loan, wishes, pre-orders and a few trains.
 * The photos are the shared static files in public/demo, so nothing is uploaded.
 */
export async function seedDemo(supabase: SupabaseClient) {
  const list = pieces as unknown as DemoPiece[];
  const rows = list.map((p) => {
    const built = buildItemRow(p.item);
    if ("error" in built) throw new Error(`Demo piece ${p.slug}: ${built.error}`);
    return built.row;
  });

  const { data: items, error } = await supabase.from("items").insert(rows).select("id, name, kind, status");
  if (error || !items) throw error ?? new Error("Demo pieces not saved");
  const idByName = new Map(items.map((i) => [i.name, i.id]));

  const photos = list.flatMap((p) => {
    const item_id = idByName.get(p.item.name);
    if (!item_id) return [];
    const names = [p.slug, ...(p.photo?.extra ?? []).map((_, n) => `${p.slug}-${n + 2}`)];
    return names.map((name, position) => ({ item_id, path: `demo/${name}.webp`, position }));
  });

  const history = events.flatMap(({ piece, ...event }) => {
    const item_id = idByName.get(piece);
    return item_id ? [{ item_id, ...event }] : [];
  });

  // The piece marked as lent gets its loan, so the loans card and the reminder show up.
  const lent = items.find((i) => i.status === "prestada");
  const today = todayISO(TIME_ZONE);
  const loan = lent && {
    item_id: lent.id,
    borrower: "Club Ferroviario del barrio",
    contact: "Andrés, el presidente",
    lent_on: shiftDays(today, -40),
    due_on: shiftDays(today, -5),
    notes: "Para la exposición de Navidad.",
  };

  await Promise.all([
    seedWarehouse(supabase, items),
    seedBoxes(supabase, idByName),
    seedRuns(supabase, idByName, today),
    supabase.from("item_photos").insert(photos),
    supabase.from("item_events").insert(history),
    supabase.from("wishes").insert(wishes),
    loan ? supabase.from("item_loans").insert(loan) : null,
    ...compositions.map(async (comp) => {
      const ids = comp.pieces.map((n) => idByName.get(n)).filter((id): id is string => !!id);
      const { data } = await supabase
        .from("compositions")
        .insert({ name: comp.name, notes: comp.notes })
        .select("id")
        .single();
      if (data && ids.length) {
        await supabase
          .from("composition_items")
          .insert(ids.map((item_id, position) => ({ composition_id: data.id, item_id, position })));
      }
    }),
  ]);

  // Last, so it isn't placed in the storeroom first.
  await seedTrash(supabase);
}

// Two boxes: pieces bought together under one reference.
const DEMO_BOXES = [
  {
    name: "Set de vagones Roco",
    notes: "Venían juntos en una caja de dos vagones de mercancías.",
    pieces: ["Bordes altos Eaos DB AG", "Cisterna VTG DB"],
  },
  {
    name: "Caja de inicio Märklin Digital",
    notes: "La caja de inicio: mando, vías y la primera locomotora.",
    pieces: ["Mobile Station 2", "Vía recta C 188,3 mm (10 uds.)"],
  },
];

async function seedBoxes(supabase: SupabaseClient, idByName: Map<string, string>) {
  for (const box of DEMO_BOXES) {
    const { data, error } = await supabase
      .from("item_boxes")
      .insert({ name: box.name, notes: box.notes })
      .select("id")
      .single();
    if (error || !data) return; // The boxes migration hasn't run yet: the demo works without it.
    const ids = box.pieces.map((n) => idByName.get(n)).filter((id): id is string => !!id);
    await supabase.from("items").update({ box_id: data.id }).in("id", ids);
  }
}

// Running sessions, so the hours card and the service warning have something to show:
// the Mikado is past its 20 hours since the last service, the 103 is close to them.
const DEMO_RUNS: { piece: string; daysAgo: number; minutes: number; notes?: string }[] = [
  { piece: "RENFE 141F-2332 «Mikado»", daysAgo: 52, minutes: 240, notes: "Jornada de puertas abiertas del club" },
  { piece: "RENFE 141F-2332 «Mikado»", daysAgo: 38, minutes: 180 },
  { piece: "RENFE 141F-2332 «Mikado»", daysAgo: 24, minutes: 300, notes: "Exposición, todo el día dando vueltas" },
  { piece: "RENFE 141F-2332 «Mikado»", daysAgo: 10, minutes: 270 },
  { piece: "RENFE 141F-2332 «Mikado»", daysAgo: 3, minutes: 330 },
  { piece: "DB BR 103.1 «TEE»", daysAgo: 45, minutes: 150 },
  { piece: "DB BR 103.1 «TEE»", daysAgo: 30, minutes: 240, notes: "Con el TEE completo en la maqueta" },
  { piece: "DB BR 103.1 «TEE»", daysAgo: 17, minutes: 360 },
  { piece: "DB BR 103.1 «TEE»", daysAgo: 6, minutes: 300 },
  { piece: "01 118 «Historische Eisenbahn Frankfurt»", daysAgo: 21, minutes: 90 },
  { piece: "01 118 «Historische Eisenbahn Frankfurt»", daysAgo: 8, minutes: 120, notes: "Probando los CVs nuevos" },
  { piece: "RENFE 333.083", daysAgo: 14, minutes: 60 },
];

async function seedRuns(supabase: SupabaseClient, idByName: Map<string, string>, today: string) {
  const runs = DEMO_RUNS.flatMap(({ piece, daysAgo, minutes, notes }) => {
    const item_id = idByName.get(piece);
    return item_id ? [{ item_id, ran_on: shiftDays(today, -daysAgo), minutes, notes: notes ?? null }] : [];
  });
  await supabase.from("item_runs").insert(runs); // Fails quietly before the migration.
}

// One piece in the bin, so the bin page shows how it works.
async function seedTrash(supabase: SupabaseClient) {
  const built = buildItemRow({
    kind: "vagon",
    traction: null,
    system: null,
    name: "Vagón cerrado J RENFE (repetido)",
    manufacturer: "Electrotren",
    catalog_ref: "12001K",
    scale: "H0",
    epoch: "IV",
    railway: "RENFE",
    road_number: "",
    dcc_address: "",
    condition: "usado",
    status: "coleccion",
    purchase_price: "12",
    estimated_value: "",
    purchase_date: "",
    location: "",
    tags: "",
    notes: "Lo apunté dos veces por error.",
    details: { wagonSubtype: "Cerrado" },
  });
  if ("error" in built) return;
  const { data } = await supabase.from("items").insert(built.row).select("id").single();
  if (!data) return;
  await supabase.from("item_photos").insert({ item_id: data.id, path: "demo/vagon-j.webp", position: 0 });
  const { error } = await supabase.rpc("trash_item", { p_id: data.id });
  // Before the migration there's no bin: don't leave a duplicate in the collection.
  if (error) await supabase.from("items").delete().eq("id", data.id);
}

// A small storeroom with every piece that's at home (not sold, lent or still on pre-order):
// locomotives on unit A, the rest on unit B, sorted by kind and filled from the bottom up.
const DEMO_WAREHOUSE = { name: "Trastero", racks: 2, bays: 3, levels: 3 };
const KIND_ORDER = ["locomotora", "automotor", "coche", "vagon", "accesorio"];

type SeededItem = { id: string; name: string; kind: string; status: string };

async function seedWarehouse(supabase: SupabaseClient, items: SeededItem[]) {
  const { error } = await supabase.from("warehouses").insert(DEMO_WAREHOUSE);
  if (error) return; // The almacen_3d migration hasn't run yet: the demo works without it.
  const t = makeT({}); // The demo collection is in Spanish.

  const { racks, bays, levels } = DEMO_WAREHOUSE;
  const perRack = bays * levels;
  const shelf = (k: number): Slot => ({
    rack: Math.floor(k / perRack) + 1,
    bay: ((k % perRack) % bays) + 1,
    level: Math.floor((k % perRack) / bays) + 1,
  });

  const home = items
    .filter((i) => i.status === "coleccion")
    .sort(
      (a, b) =>
        KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) ||
        a.name.localeCompare(b.name, "es", { numeric: true }),
    );
  const locos = home.filter((i) => i.kind === "locomotora");
  const rest = home.filter((i) => i.kind !== "locomotora");
  // Each group is spread over its own shelves; when there are more pieces than shelves they pile up.
  const spread = (group: SeededItem[], first: number, count: number) =>
    group.map((item, n) => ({ item, slot: shelf(first + Math.floor((n * count) / Math.max(group.length, count))) }));
  const placed = [...spread(locos, 0, perRack), ...spread(rest, perRack, (racks - 1) * perRack)];

  await Promise.all(
    placed.map(({ item, slot }) =>
      supabase
        .from("items")
        .update({
          shelf_rack: slot.rack,
          shelf_bay: slot.bay,
          shelf_level: slot.level,
          location: slotLocation(DEMO_WAREHOUSE.name, slot, t),
        })
        .eq("id", item.id),
    ),
  );
}

function shiftDays(iso: string, days: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
