import { tr } from "@/lib/i18n/server";
import { fetchAll } from "@/lib/fetch-all";
import { requireUser } from "@/lib/supabase/server";
import { TIME_ZONE, todayISO } from "@/lib/dates";

// Full backup of the user's data as JSON. Photos and documents aren't included, only their paths.
export async function GET() {
  const { supabase } = await requireUser();
  const tables = [
    "items",
    "item_photos",
    "item_events",
    "item_loans",
    "item_documents",
    "compositions",
    "composition_items",
    "wishes",
    "user_settings",
    "item_boxes",
    "item_runs",
  ] as const;
  const results = await Promise.all(
    tables.map((t) => fetchAll((from, to) => supabase.from(t).select("*").range(from, to))),
  );

  // Boxes and hours of use only exist once their migration has run: missing is fine.
  const optional = new Set<string>(["item_boxes", "item_runs"]);
  const failed = results.find((r, i) => r.error && !optional.has(tables[i]));
  if (failed) return new Response(await tr("No se ha podido crear la copia"), { status: 500 });

  const backup = {
    app: "railodex",
    version: 1,
    exportedAt: new Date().toISOString(),
    data: Object.fromEntries(tables.map((t, i) => [t, results[i].data ?? []])),
  };

  const day = todayISO(TIME_ZONE);
  return new Response(JSON.stringify(backup, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="railodex-copia-${day}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
