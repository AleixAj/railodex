"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/server";
import { isUuid } from "@/lib/ids";
import { tr } from "@/lib/i18n/server";
import { limitMessage } from "@/lib/plan";
import { purgeTrash } from "@/lib/trash";

export async function restoreItem(itemId: string): Promise<{ error?: string; ok?: boolean }> {
  if (!isUuid(itemId)) return { error: await tr("No se ha encontrado el artículo.") };
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("restore_item", { p_id: itemId });
  if (error?.hint === "plan_limit") return { error: await limitMessage() };
  if (error) return { error: await tr("No se ha podido recuperar. Vuelve a intentarlo.") };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function eraseForGood(itemId: string): Promise<{ error?: string }> {
  if (!isUuid(itemId)) return {};
  const { supabase } = await requireUser();
  const { error } = await purgeTrash(supabase, [itemId]);
  if (error) return { error: await tr("No se ha podido borrar. Vuelve a intentarlo.") };
  revalidatePath("/papelera");
  return {};
}

export async function emptyTrash(): Promise<{ error?: string }> {
  const { supabase } = await requireUser();
  const { data, error: listError } = await supabase.rpc("my_trash");
  if (listError) return { error: await tr("No se ha podido vaciar la papelera. Vuelve a intentarlo.") };
  const ids = ((data ?? []) as { id: string }[]).map((r) => r.id);
  if (ids.length) {
    const { error } = await purgeTrash(supabase, ids);
    if (error) return { error: await tr("No se ha podido vaciar la papelera. Vuelve a intentarlo.") };
  }
  revalidatePath("/papelera");
  return {};
}
