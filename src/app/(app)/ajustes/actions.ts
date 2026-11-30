"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { PHOTO_BUCKET, storageFiles } from "@/lib/photos";
import { DOC_BUCKET } from "@/lib/documents";

export type SettingsState = { error?: string; ok?: string; name?: string };

export async function updateName(prev: SettingsState, fd: FormData): Promise<SettingsState> {
  const name = String(fd.get("name") ?? "")
    .trim()
    .slice(0, 60);
  const { supabase } = await requireUser();
  const { error } = await supabase.auth.updateUser({ data: { name } });
  if (error) return { name, error: "No se ha podido guardar el nombre." };
  // The name is read from the session token, so refresh it or the old one keeps showing.
  await supabase.auth.refreshSession();
  revalidatePath("/", "layout");
  return { name, ok: "Nombre guardado." };
}

export async function updatePassword(prev: SettingsState, fd: FormData): Promise<SettingsState> {
  const password = String(fd.get("password") ?? "");
  const repeat = String(fd.get("repeat") ?? "");
  if (password.length < 8) return { error: "La contraseña tiene que tener al menos 8 caracteres." };
  if (password !== repeat) return { error: "Las dos contraseñas no coinciden." };

  const { supabase } = await requireUser();
  const { error } = await supabase.auth.updateUser({ password });
  if (error?.code === "same_password") return { error: "Es la misma contraseña que ya tenías." };
  if (error?.code === "reauthentication_needed") {
    return { error: "Por seguridad, cierra sesión, vuelve a entrar y cámbiala justo después." };
  }
  if (error) return { error: "No se ha podido cambiar la contraseña." };
  return { ok: "Contraseña cambiada." };
}

// ─── Share link ──────────────────────────────────────────────

export async function createShare() {
  const { supabase } = await requireUser();
  // 24 random bytes: long enough that nobody can guess someone else's link.
  const token = randomBytes(24).toString("base64url");
  await supabase.from("shares").upsert({ token }, { onConflict: "user_id" });
  revalidatePath("/ajustes");
}

export async function setShareValues(show: boolean) {
  const { supabase } = await requireUser();
  await supabase.from("shares").update({ show_values: show }).not("token", "is", null);
  revalidatePath("/ajustes");
}

export async function deleteShare() {
  const { supabase } = await requireUser();
  await supabase.from("shares").delete().not("token", "is", null);
  revalidatePath("/ajustes");
}

// ─── Email reminders ─────────────────────────────────────────

export async function setReminders(on: boolean) {
  const { supabase } = await requireUser();
  await supabase.from("user_settings").upsert({ email_reminders: on }, { onConflict: "user_id" });
  revalidatePath("/ajustes");
}

// ─── Delete the account ──────────────────────────────────────

export async function deleteAccount(prev: SettingsState, fd: FormData): Promise<SettingsState> {
  if (
    String(fd.get("confirm") ?? "")
      .trim()
      .toUpperCase() !== "BORRAR"
  ) {
    return { error: "Escribe BORRAR, en mayúsculas o minúsculas, para confirmar." };
  }
  const { supabase } = await requireUser();

  // Files first: Supabase doesn't let the database delete them, and once the
  // account is gone nobody could.
  const [{ data: photos }, { data: docs }] = await Promise.all([
    supabase.from("item_photos").select("path"),
    supabase.from("item_documents").select("path"),
  ]);
  const photoFiles = (photos ?? []).flatMap((p) => storageFiles(p.path));
  const docFiles = (docs ?? []).map((d) => d.path);
  for (let i = 0; i < photoFiles.length; i += 100) {
    await supabase.storage.from(PHOTO_BUCKET).remove(photoFiles.slice(i, i + 100));
  }
  for (let i = 0; i < docFiles.length; i += 100) {
    await supabase.storage.from(DOC_BUCKET).remove(docFiles.slice(i, i + 100));
  }

  const { error } = await supabase.rpc("delete_my_account");
  if (error) return { error: "No se ha podido borrar la cuenta. Vuelve a intentarlo en un rato." };
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login?borrada=1");
}
