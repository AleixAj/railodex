"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function signOut() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  // Leaving the demo: nobody can come back into an anonymous account, so delete it now.
  if (data?.claims?.is_anonymous === true) await supabase.rpc("delete_my_account");
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
