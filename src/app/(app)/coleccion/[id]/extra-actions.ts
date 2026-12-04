"use server";

import { tr } from "@/lib/i18n/server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/supabase/server";
import { isISODate, TIME_ZONE, todayISO } from "@/lib/dates";
import { DOC_BUCKET, DOC_TYPES, MAX_DOC_BYTES } from "@/lib/documents";
import { isUuid } from "@/lib/ids";

const text = (fd: FormData, key: string, max: number) =>
  String(fd.get(key) ?? "")
    .trim()
    .slice(0, max);

// ─── Loans ───────────────────────────────────────────────────

export type LoanState = { error?: string; ok?: number; values?: Record<string, string> };

export async function lendItem(itemId: string, prev: LoanState, fd: FormData): Promise<LoanState> {
  const borrower = text(fd, "borrower", 120);
  const contact = text(fd, "contact", 200);
  const lent_on = text(fd, "lent_on", 10) || todayISO(TIME_ZONE);
  const due_on = text(fd, "due_on", 10);
  const notes = text(fd, "notes", 1000);
  const values = { borrower, contact, lent_on, due_on, notes };

  if (!borrower) return { values, error: await tr("Escribe a quién se lo prestas.") };
  if (!isISODate(lent_on)) return { values, error: await tr("La fecha del préstamo no es válida.") };
  if (due_on && !isISODate(due_on)) return { values, error: await tr("La fecha de devolución no es válida.") };
  if (due_on && due_on < lent_on) return { values, error: await tr("La devolución no puede ser antes del préstamo.") };

  const { supabase } = await requireUser();
  const { data: item } = await supabase.from("items").select("status").eq("id", itemId).maybeSingle();
  if (!item) return { values, error: await tr("No se ha encontrado el artículo.") };
  if (item.status === "vendida")
    return { values, error: await tr("Está marcado como vendido. Cambia antes su estado.") };
  if (item.status === "preventa")
    return { values, error: await tr("Todavía no lo tienes: está reservado y aún no ha llegado.") };
  const { error } = await supabase.from("item_loans").insert({
    item_id: itemId,
    borrower,
    contact: contact || null,
    lent_on,
    due_on: due_on || null,
    notes: notes || null,
  });
  // 23505: there's already an open loan (two tabs, or a double click).
  if (error?.code === "23505") return { values, error: await tr("Este artículo ya está prestado.") };
  if (error) return { values, error: await tr("No se ha podido guardar el préstamo.") };
  await supabase.from("items").update({ status: "prestada" }).eq("id", itemId);
  revalidatePath("/", "layout");
  return { ok: Date.now() };
}

export async function returnItem(itemId: string, loanId: string) {
  const { supabase } = await requireUser();
  const { data: loan } = await supabase
    .from("item_loans")
    .select("lent_on")
    .eq("id", loanId)
    .eq("item_id", itemId)
    .maybeSingle();
  if (!loan) return { error: await tr("No se ha encontrado el préstamo.") };
  // Returned "today", unless the loan was dated in the future by mistake.
  const today = todayISO(TIME_ZONE);
  const returned_on = today < loan.lent_on ? loan.lent_on : today;
  const { error } = await supabase.from("item_loans").update({ returned_on }).eq("id", loanId).eq("item_id", itemId);
  if (error) return { error: await tr("No se ha podido marcar como devuelto.") };
  await supabase.from("items").update({ status: "coleccion" }).eq("id", itemId).eq("status", "prestada");
  revalidatePath("/", "layout");
  return {};
}

export async function deleteLoan(itemId: string, loanId: string) {
  const { supabase } = await requireUser();
  await supabase.from("item_loans").delete().eq("id", loanId).eq("item_id", itemId).not("returned_on", "is", null);
  revalidatePath(`/coleccion/${itemId}`);
}

// ─── Documents ───────────────────────────────────────────────
// The browser uploads the file straight to Storage (so big PDFs don't pass through
// our server); this only writes down that it exists.

export async function saveDocument(
  itemId: string,
  doc: { path: string; name: string; mime: string; size: number },
): Promise<{ error?: string }> {
  const { supabase, userId } = await requireUser();
  const [owner, item, file] = doc.path.split("/");
  const valid =
    owner === userId &&
    item === itemId &&
    /^[0-9a-f-]{36}\.(pdf|jpg|png|webp)$/.test(file ?? "") &&
    DOC_TYPES.some((t) => t.mime === doc.mime) &&
    doc.size > 0 &&
    doc.size <= MAX_DOC_BYTES;
  if (!valid) return { error: await tr("Ese archivo no se puede guardar.") };

  const name = doc.name.trim().slice(0, 200) || "Documento";
  const { error } = await supabase
    .from("item_documents")
    .insert({ item_id: itemId, path: doc.path, name, mime: doc.mime, size_bytes: doc.size });
  if (error) {
    await supabase.storage.from(DOC_BUCKET).remove([doc.path]);
    return {
      error:
        error.hint === "document_limit" ? await tr("Ya tiene 10 documentos.") : await tr("No se ha podido guardar."),
    };
  }
  revalidatePath(`/coleccion/${itemId}`);
  return {};
}

export async function deleteDocument(itemId: string, docId: string) {
  if (!isUuid(docId)) return;
  const { supabase } = await requireUser();
  const { data } = await supabase.from("item_documents").select("path").eq("id", docId).maybeSingle();
  if (!data) return;
  await supabase.from("item_documents").delete().eq("id", docId);
  await supabase.storage.from(DOC_BUCKET).remove([data.path]);
  revalidatePath(`/coleccion/${itemId}`);
}
