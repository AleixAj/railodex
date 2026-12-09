"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/server";
import { isUuid } from "@/lib/ids";
import { tr } from "@/lib/i18n/server";

// A box ("caja" or set) groups pieces that were sold together under one reference.
// A piece is in at most one box; a box with no pieces left is removed.

type Result = { error?: string };

const cleanName = (name: string) => name.trim().replace(/\s+/g, " ").slice(0, 200);

export async function createBox(itemId: string, name: string): Promise<Result> {
  const boxName = cleanName(name);
  if (!isUuid(itemId)) return { error: await tr("No se ha encontrado el artículo.") };
  if (!boxName) return { error: await tr("Ponle un nombre a la caja.") };
  const { supabase } = await requireUser();
  const { data: box, error } = await supabase.from("item_boxes").insert({ name: boxName }).select("id").single();
  if (error?.hint === "box_limit") return { error: await tr("Has llegado al máximo de 200 cajas.") };
  if (error || !box) return { error: await tr("No se ha podido crear la caja.") };
  const { error: moveError } = await supabase.from("items").update({ box_id: box.id }).eq("id", itemId);
  if (moveError) {
    await supabase.from("item_boxes").delete().eq("id", box.id);
    return { error: await tr("No se ha podido crear la caja.") };
  }
  revalidatePath(`/coleccion/${itemId}`);
  return {};
}

/** Puts a piece (this one or another) into an existing box. */
export async function putInBox(itemId: string, boxId: string, pageId = itemId): Promise<Result> {
  if (!isUuid(itemId) || !isUuid(boxId)) return { error: await tr("No se ha encontrado la caja.") };
  const { supabase } = await requireUser();
  const { data: before } = await supabase.from("items").select("box_id").eq("id", itemId).maybeSingle();
  const { error } = await supabase.from("items").update({ box_id: boxId }).eq("id", itemId);
  if (error) return { error: await tr("No se ha podido meter en la caja.") };
  if (before?.box_id && before.box_id !== boxId) await dropIfEmpty(before.box_id);
  revalidatePath(`/coleccion/${pageId}`);
  revalidatePath(`/coleccion/${itemId}`);
  return {};
}

export async function takeOutOfBox(itemId: string, pageId = itemId): Promise<Result> {
  if (!isUuid(itemId)) return {};
  const { supabase } = await requireUser();
  const { data: before } = await supabase.from("items").select("box_id").eq("id", itemId).maybeSingle();
  const { error } = await supabase.from("items").update({ box_id: null }).eq("id", itemId);
  if (error) return { error: await tr("No se ha podido sacar de la caja.") };
  if (before?.box_id) await dropIfEmpty(before.box_id);
  revalidatePath(`/coleccion/${pageId}`);
  revalidatePath(`/coleccion/${itemId}`);
  return {};
}

export async function renameBox(boxId: string, name: string, pageId: string): Promise<Result> {
  const boxName = cleanName(name);
  if (!isUuid(boxId)) return {};
  if (!boxName) return { error: await tr("Ponle un nombre a la caja.") };
  const { supabase } = await requireUser();
  const { error } = await supabase.from("item_boxes").update({ name: boxName }).eq("id", boxId);
  if (error) return { error: await tr("No se ha podido cambiar el nombre.") };
  revalidatePath(`/coleccion/${pageId}`);
  return {};
}

async function dropIfEmpty(boxId: string) {
  const { supabase } = await requireUser();
  // Pieces in the bin are hidden from this count but keep their box_id; if the box goes,
  // the foreign key just takes them out of it.
  const { count } = await supabase.from("items").select("id", { count: "exact", head: true }).eq("box_id", boxId);
  if (count === 0) await supabase.from("item_boxes").delete().eq("id", boxId);
}
