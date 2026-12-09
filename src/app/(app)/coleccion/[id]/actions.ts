"use server";

import { tr } from "@/lib/i18n/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { parseAmount } from "@/lib/numbers";
import { isISODate, TIME_ZONE, todayISO } from "@/lib/dates";
import { PHOTO_BUCKET, storageFiles } from "@/lib/photos";
import { DOC_BUCKET } from "@/lib/documents";
import { EVENT_KINDS, STATUSES } from "@/lib/catalog";
import { isMissingFunction } from "@/lib/trash";
import { isUuid } from "@/lib/ids";

/** Moves the piece to the bin (Papelera), where it stays 30 days and can be brought back. */
export async function deleteItem(itemId: string) {
  if (!isUuid(itemId)) return { error: await tr("No se ha encontrado el artículo.") };
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("trash_item", { p_id: itemId });
  if (!error) {
    revalidatePath("/", "layout");
    redirect(`/coleccion?borrado=${itemId}`);
  }
  if (!isMissingFunction(error)) return { error: await tr("No se ha podido borrar el artículo.") };
  // The papelera migration isn't in this database yet: delete it for good, as before.
  return eraseItem(supabase, itemId);
}

async function eraseItem(supabase: Awaited<ReturnType<typeof requireUser>>["supabase"], itemId: string) {
  const [{ data: photos }, { data: docs }] = await Promise.all([
    supabase.from("item_photos").select("path").eq("item_id", itemId),
    supabase.from("item_documents").select("path").eq("item_id", itemId),
  ]);
  const { error } = await supabase.from("items").delete().eq("id", itemId);
  if (error) return { error: await tr("No se ha podido borrar el artículo.") };
  const files = (photos ?? []).flatMap((p) => storageFiles(p.path));
  if (files.length) await supabase.storage.from(PHOTO_BUCKET).remove(files);
  if (docs?.length) await supabase.storage.from(DOC_BUCKET).remove(docs.map((d) => d.path));
  revalidatePath("/", "layout");
  redirect("/coleccion");
}

export async function setStatus(itemId: string, status: string) {
  if (!STATUSES.some((s) => s.id === status)) return;
  const { supabase } = await requireUser();
  await supabase.from("items").update({ status }).eq("id", itemId);
  // Moving it out of "Prestado" by hand means it's back (or gone): close the open loan
  // so it doesn't keep showing as late on Inicio.
  if (status !== "prestada") {
    const today = todayISO(TIME_ZONE);
    const { data: open } = await supabase
      .from("item_loans")
      .select("id, lent_on")
      .eq("item_id", itemId)
      .is("returned_on", null)
      .maybeSingle();
    if (open) {
      await supabase
        .from("item_loans")
        .update({ returned_on: today < open.lent_on ? open.lent_on : today })
        .eq("id", open.id);
    }
  }
  // Selling a piece changes totals on Inicio, Colección and Estadísticas too.
  revalidatePath("/", "layout");
}

// `values` goes back on errors so the form can refill itself (React clears it after submitting).
export type EventState = { error?: string; ok?: number; values?: Record<string, string> };

export async function addEvent(itemId: string, prev: EventState, formData: FormData): Promise<EventState> {
  const { supabase } = await requireUser();
  const title = String(formData.get("title") ?? "")
    .trim()
    .slice(0, 200);
  const kind = String(formData.get("kind") ?? "mantenimiento");
  const happened_on = String(formData.get("happened_on") ?? "") || todayISO(TIME_ZONE);
  const cost = parseAmount(String(formData.get("cost") ?? ""));
  const notes =
    String(formData.get("notes") ?? "")
      .trim()
      .slice(0, 2000) || null;

  const values = {
    title,
    kind,
    happened_on,
    cost: String(formData.get("cost") ?? ""),
    notes: notes ?? "",
  };
  if (!title) return { values, error: await tr("Escribe qué se ha hecho.") };
  if (!EVENT_KINDS.some((k) => k.id === kind)) return { values, error: await tr("Tipo no válido.") };
  if (!isISODate(happened_on)) return { values, error: await tr("La fecha no es válida.") };
  if (Number.isNaN(cost)) return { values, error: await tr("El coste no es un número válido.") };

  const { error } = await supabase
    .from("item_events")
    .insert({ item_id: itemId, title, kind, happened_on, cost, notes });
  if (error) return { values, error: await tr("No se ha podido guardar.") };
  revalidatePath("/", "layout");
  return { ok: Date.now() };
}

export async function deleteEvent(itemId: string, eventId: string) {
  const { supabase } = await requireUser();
  await supabase.from("item_events").delete().eq("id", eventId);
  revalidatePath(`/coleccion/${itemId}`);
}
