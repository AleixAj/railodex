"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/server";
import { isUuid } from "@/lib/ids";
import { tr } from "@/lib/i18n/server";
import { isISODate, TIME_ZONE, todayISO } from "@/lib/dates";
import { sanitizeDetails } from "@/lib/details";
import type { Cv } from "@/lib/cvs";

// ─── Decoder CVs ─────────────────────────────────────────────

export async function saveCvs(itemId: string, cvs: Cv[]): Promise<{ error?: string }> {
  if (!isUuid(itemId)) return { error: await tr("No se ha encontrado el artículo.") };
  const { supabase } = await requireUser();
  const { data: item } = await supabase
    .from("items")
    .select("kind, traction, system, details")
    .eq("id", itemId)
    .maybeSingle();
  if (!item) return { error: await tr("No se ha encontrado el artículo.") };
  // Through the same cleaner as the form, so only digital locos keep them and values stay 0–255.
  const details = sanitizeDetails({ ...(item.details ?? {}), cvs }, item);
  const { error } = await supabase.from("items").update({ details }).eq("id", itemId);
  if (error) return { error: await tr("No se han podido guardar los CVs.") };
  revalidatePath(`/coleccion/${itemId}`);
  return {};
}

// ─── Hours of use ────────────────────────────────────────────

export type RunState = { error?: string; ok?: number; values?: Record<string, string> };

export async function addRun(itemId: string, prev: RunState, fd: FormData): Promise<RunState> {
  if (!isUuid(itemId)) return { error: await tr("No se ha encontrado el artículo.") };
  const hours = Number(String(fd.get("hours") ?? "0").replace(",", ".") || 0);
  const mins = Number(String(fd.get("minutes") ?? "0") || 0);
  const ran_on = String(fd.get("ran_on") ?? "") || todayISO(TIME_ZONE);
  const notes =
    String(fd.get("notes") ?? "")
      .trim()
      .slice(0, 500) || null;
  const values = {
    hours: String(fd.get("hours") ?? ""),
    minutes: String(fd.get("minutes") ?? ""),
    ran_on,
    notes: notes ?? "",
  };
  const minutes = Math.round(hours * 60 + mins);
  if (!Number.isFinite(minutes) || hours < 0 || mins < 0)
    return { values, error: await tr("El tiempo no es un número válido.") };
  if (minutes < 1) return { values, error: await tr("Escribe cuánto tiempo ha funcionado.") };
  if (minutes > 1440) return { values, error: await tr("Una sesión no puede pasar de 24 horas.") };
  if (!isISODate(ran_on)) return { values, error: await tr("La fecha no es válida.") };
  if (ran_on > todayISO(TIME_ZONE)) return { values, error: await tr("La fecha no puede ser futura.") };

  const { supabase } = await requireUser();
  const { error } = await supabase.from("item_runs").insert({ item_id: itemId, ran_on, minutes, notes });
  if (error?.hint === "run_limit") return { values, error: await tr("Has llegado al máximo de sesiones.") };
  if (error) return { values, error: await tr("No se ha podido guardar.") };
  revalidatePath(`/coleccion/${itemId}`);
  revalidatePath("/mantenimiento");
  return { ok: Date.now() };
}

export async function deleteRun(itemId: string, runId: string) {
  if (!isUuid(runId) || !isUuid(itemId)) return;
  const { supabase } = await requireUser();
  await supabase.from("item_runs").delete().eq("id", runId);
  revalidatePath(`/coleccion/${itemId}`);
  revalidatePath("/mantenimiento");
}
