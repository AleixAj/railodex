import "server-only";
import { cookies } from "next/headers";
import { INTL_LOCALE, LOCALE_COOKIE, readLocale } from "./config";
import { DICTIONARIES } from "./dictionaries";
import { makeT } from "./translate";

/** The visitor's language, from the cookie set by the language picker. */
export async function getLocale() {
  return readLocale((await cookies()).get(LOCALE_COOKIE)?.value);
}

/** t() for server components, server actions and metadata. */
export async function getT() {
  const locale = await getLocale();
  return Object.assign(makeT(DICTIONARIES[locale]), { locale, intl: INTL_LOCALE[locale] });
}

/** One translated text, for server actions that only need a message or two. */
export async function tr(text: string, vars?: Record<string, string | number>) {
  return (await getT())(text, vars);
}
