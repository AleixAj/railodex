import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PHOTO_BUCKET, storageFiles } from "./photos";
import { DOC_BUCKET } from "./documents";

/** Days a piece stays in the bin before it's erased for good. Keep in sync with purge_trash(). */
export const TRASH_DAYS = 30;

export type TrashRow = {
  id: string;
  kind: string;
  name: string;
  manufacturer: string;
  catalog_ref: string | null;
  scale: string;
  deleted_at: string;
  photo: string | null;
};

/** PostgREST's "no such function": the papelera migration hasn't been run yet. */
export const isMissingFunction = (error: { code?: string } | null | undefined) => error?.code === "PGRST202";

/**
 * Erases pieces from the bin for good: the given ids, or with null the ones past
 * TRASH_DAYS. The database deletes the rows and hands back the stored files, which
 * only the Storage API can remove.
 */
export async function purgeTrash(supabase: SupabaseClient, ids: string[] | null) {
  const { data, error } = await supabase.rpc("purge_trash", { p_ids: ids });
  if (error) return { error };
  const files = (data ?? {}) as { photos?: string[]; docs?: string[] };
  const photos = (files.photos ?? []).flatMap(storageFiles);
  const docs = files.docs ?? [];
  for (let i = 0; i < photos.length; i += 100) {
    await supabase.storage.from(PHOTO_BUCKET).remove(photos.slice(i, i + 100));
  }
  for (let i = 0; i < docs.length; i += 100) {
    await supabase.storage.from(DOC_BUCKET).remove(docs.slice(i, i + 100));
  }
  return { error: null };
}

/** Days left before a piece in the bin is erased, rounded up (30 right after deleting it). */
export function daysLeft(deletedAt: string, now = Date.now()) {
  const gone = Date.parse(deletedAt) + TRASH_DAYS * 86_400_000;
  return Math.max(0, Math.ceil((gone - now) / 86_400_000));
}
