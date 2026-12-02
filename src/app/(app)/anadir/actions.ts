"use server";

import { tr } from "@/lib/i18n/server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/server";
import { isLimitError, remainingSlots, limitMessage } from "@/lib/plan";
import { buildItemRow, type ItemPayload } from "@/lib/item-row";

export type { ItemPayload };

export async function saveItem(payload: ItemPayload, itemId?: string): Promise<{ id?: string; error?: string }> {
  const { supabase } = await requireUser();

  if (!itemId && (await remainingSlots(supabase)) === 0) return { error: await limitMessage() };
  const built = buildItemRow(payload);
  if ("error" in built) return { error: await tr(built.error ?? "") };
  const row = built.row;

  const res = itemId
    ? await supabase.from("items").update(row).eq("id", itemId).select("id").single()
    : await supabase.from("items").insert(row).select("id").single();

  if (isLimitError(res.error)) return { error: await limitMessage() };
  if (res.error || !res.data) return { error: await tr("No se ha podido guardar el artículo. Inténtalo de nuevo.") };
  revalidatePath("/", "layout");
  return { id: res.data.id };
}
