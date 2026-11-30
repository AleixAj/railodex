import "server-only";
import { createServerClient } from "@supabase/ssr";
import { supabaseEnv } from "./env";

/**
 * A client that never sends the visitor's session. The shared collection is read as
 * "anon" on purpose: a logged-in visitor would otherwise be checked as themselves
 * and couldn't see someone else's photos.
 */
export function createAnonClient() {
  const { url, key } = supabaseEnv();
  return createServerClient(url, key, { cookies: { getAll: () => [], setAll() {} } });
}
