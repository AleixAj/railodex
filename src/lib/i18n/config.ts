// Languages the app speaks. Spanish is the original: every text in the code is written
// in Spanish and the other dictionaries translate from it (see translate.ts).
export const LOCALES = ["ca", "es", "en", "fr"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "es";

/** Cookie that remembers the chosen language between visits (works in the demo too). */
export const LOCALE_COOKIE = "lang";

/** What Intl (dates, money, numbers) needs for each language. */
export const INTL_LOCALE: Record<Locale, string> = { ca: "ca-ES", es: "es-ES", en: "en-GB", fr: "fr-FR" };

export function readLocale(value: string | null | undefined): Locale {
  return (LOCALES as readonly string[]).includes(value ?? "") ? (value as Locale) : DEFAULT_LOCALE;
}
