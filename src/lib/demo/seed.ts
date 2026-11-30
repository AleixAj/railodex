import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { buildItemRow, type ItemPayload } from "@/lib/item-row";
import { TIME_ZONE, todayISO } from "@/lib/dates";
import pieces from "./pieces.json";
import wishes from "./wishes.json";
import compositions from "./compositions.json";
import events from "./events.json";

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

  const { data: items, error } = await supabase.from("items").insert(rows).select("id, name, status");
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
}

function shiftDays(iso: string, days: number) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
