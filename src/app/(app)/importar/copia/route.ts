import { tr } from "@/lib/i18n/server";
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
  ] as const;
  const results = await Promise.all(tables.map((t) => supabase.from(t).select("*")));

  const failed = results.find((r) => r.error);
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
