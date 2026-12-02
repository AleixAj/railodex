"use server";

import { tr } from "@/lib/i18n/server";
import { DICTIONARIES } from "@/lib/i18n/dictionaries";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/supabase/server";
import { PHOTO_BUCKET } from "@/lib/photos";
import { DOC_BUCKET } from "@/lib/documents";

export type SettingsState = { error?: string; ok?: string; name?: string };

export async function updateName(prev: SettingsState, fd: FormData): Promise<SettingsState> {
  const name = String(fd.get("name") ?? "")
    .trim()
    .slice(0, 60);
  const { supabase } = await requireUser();
  const { error } = await supabase.auth.updateUser({ data: { name } });
  if (error) return { name, error: await tr("No se ha podido guardar el nombre.") };
  // The name is read from the session token, so refresh it or the old one keeps showing.
  await supabase.auth.refreshSession();
  revalidatePath("/", "layout");
  return { name, ok: await tr("Nombre guardado.") };
}

export async function updatePassword(prev: SettingsState, fd: FormData): Promise<SettingsState> {
  const password = String(fd.get("password") ?? "");
  const repeat = String(fd.get("repeat") ?? "");
  if (password.length < 8) return { error: await tr("La contraseña tiene que tener al menos 8 caracteres.") };
  if (password !== repeat) return { error: await tr("Las dos contraseñas no coinciden.") };

  const { supabase } = await requireUser();
  const { error } = await supabase.auth.updateUser({ password });
  if (error?.code === "same_password") return { error: await tr("Es la misma contraseña que ya tenías.") };
  if (error?.code === "reauthentication_needed") {
    return { error: await tr("Por seguridad, cierra sesión, vuelve a entrar y cámbiala justo después.") };
  }
  if (error) return { error: await tr("No se ha podido cambiar la contraseña.") };
  return { ok: await tr("Contraseña cambiada.") };
}

// ─── Share link ──────────────────────────────────────────────

export async function createShare() {
  const { supabase, isDemo } = await requireUser();
  if (isDemo) return;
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

const CONFIRM_WORDS = new Set([
  "BORRAR",
  ...Object.values(DICTIONARIES).map((d) => (d.BORRAR ?? "BORRAR").toUpperCase()),
]);

export async function deleteAccount(prev: SettingsState, fd: FormData): Promise<SettingsState> {
  // The word is shown in the visitor's language; any language's word is accepted, in
  // case they switched language with the form open.
  const typed = String(fd.get("confirm") ?? "")
    .trim()
    .toUpperCase();
  if (!CONFIRM_WORDS.has(typed)) {
    return {
      error: await tr("Escribe {word}, en mayúsculas o minúsculas, para confirmar.", { word: await tr("BORRAR") }),
    };
  }
  const { supabase, userId } = await requireUser();

  // Files first: Supabase doesn't let the database delete them, and once the
  // account is gone nobody could. Walk the whole folder rather than trusting the
  // tables, so uploads that half-failed in the past go too.
  for (const bucket of [PHOTO_BUCKET, DOC_BUCKET]) {
    const files = await filesUnder(supabase, bucket, userId);
    for (let i = 0; i < files.length; i += 100) {
      const { error } = await supabase.storage.from(bucket).remove(files.slice(i, i + 100));
      if (error)
        return { error: await tr("No se han podido borrar tus fotos o documentos. Vuelve a intentarlo en un rato.") };
    }
  }

  const { error } = await supabase.rpc("delete_my_account");
  if (error) return { error: await tr("No se ha podido borrar la cuenta. Vuelve a intentarlo en un rato.") };
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login?borrada=1");
}

type Supabase = Awaited<ReturnType<typeof requireUser>>["supabase"];

/** Every file in <bucket>/<userId>/<itemId>/..., page by page. */
async function filesUnder(supabase: Supabase, bucket: string, userId: string) {
  const list = async (folder: string) => {
    const out: { name: string; id: string | null }[] = [];
    for (let offset = 0; ; offset += 1000) {
      const { data } = await supabase.storage.from(bucket).list(folder, { limit: 1000, offset });
      out.push(...(data ?? []));
      if (!data || data.length < 1000) return out;
    }
  };
  const files: string[] = [];
  for (const entry of await list(userId)) {
    // Folders come back with no id; files directly under the user's folder have one.
    if (entry.id) files.push(`${userId}/${entry.name}`);
    else
      for (const f of await list(`${userId}/${entry.name}`)) if (f.id) files.push(`${userId}/${entry.name}/${f.name}`);
  }
  return files;
}
