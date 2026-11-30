"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/server";
import { isLimitError, remainingSlots, LIMIT_MESSAGE } from "@/lib/plan";
import { buildItemRow, type ItemPayload } from "@/lib/item-row";

export type { ItemPayload };

export async function saveItem(payload: ItemPayload, itemId?: string): Promise<{ id?: string; error?: string }> {
  const { supabase } = await requireUser();

  if (!itemId && (await remainingSlots(supabase)) === 0) return { error: LIMIT_MESSAGE };
  const built = buildItemRow(payload);
  if ("error" in built) return built;
  const row = built.row;

  const res = itemId
    ? await supabase.from("items").update(row).eq("id", itemId).select("id").single()
    : await supabase.from("items").insert(row).select("id").single();

  if (isLimitError(res.error)) return { error: LIMIT_MESSAGE };
  if (res.error || !res.data) return { error: "No se ha podido guardar la pieza. Inténtalo de nuevo." };
  revalidatePath("/", "layout");
  return { id: res.data.id };
}
