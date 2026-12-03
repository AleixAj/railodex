"use server";

import { redirect } from "next/navigation";
import { updatePassword, type SettingsState } from "@/app/(app)/ajustes/actions";

/** Same checks as changing it in Ajustes; once saved, straight into the app. */
export async function setNewPassword(prev: SettingsState, fd: FormData): Promise<SettingsState> {
  const result = await updatePassword(prev, fd);
  if (result.ok) redirect("/");
  return result;
}
