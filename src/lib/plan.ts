import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { FREE_PLAN_LIMIT } from "./catalog";
import { getT } from "./i18n/server";

/**
 * How many more pieces the user can add on the free plan.
 * There's no paid plan yet, so everyone is on the free one for now.
 */
export async function remainingSlots(supabase: SupabaseClient) {
  const { count } = await supabase.from("items").select("id", { count: "exact", head: true });
  return Math.max(0, FREE_PLAN_LIMIT - (count ?? 0));
}

/** The message for an add refused by the free plan limit, in the visitor's language. */
export async function limitMessage() {
  const t = await getT();
  return t("Has llegado al límite de {n} artículos del plan Gratis. Con Pro no hay límite.", { n: FREE_PLAN_LIMIT });
}

/** The database refuses inserts past the limit too (see the limites_en_la_base migration). */
export function isLimitError(error: { hint?: string | null } | null | undefined) {
  return error?.hint === "plan_limit";
}

/**
 * Pro features (the 3D storeroom). There's no paid plan yet, so everyone has them
 * for now. When payments arrive, look the user's plan up here (and in the database).
 */
export async function hasPro(supabase: SupabaseClient) {
  void supabase;
  return true;
}
