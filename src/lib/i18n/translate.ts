import type { Locale } from "./config";

export type Messages = Record<string, string>;
export type Vars = Record<string, string | number>;
export type T = (text: string, vars?: Vars) => string;

/**
 * Builds the t() function. The key is the Spanish text itself, so the Spanish UI needs
 * no dictionary and a missing translation just shows the Spanish. "{name}" placeholders
 * are filled from vars.
 */
export function makeT(messages: Messages): T {
  return (text, vars) => {
    const found = messages[text];
    if (found === undefined && text && process.env.NODE_ENV === "development") warnMissing(messages, text);
    const out = found ?? text;
    if (!vars) return out;
    return out.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
  };
}

// Development only: says once per text when a dictionary lacks it (Spanish has no dictionary).
// Texts with no lowercase letters (DB, RENFE, H0 · 1:87, IV…) are names that stay the same.
const warned = new Set<string>();
function warnMissing(messages: Messages, text: string) {
  if (warned.has(text) || Object.keys(messages).length === 0 || !/\p{Ll}/u.test(text)) return;
  warned.add(text);
  console.warn(`[i18n] sin traducir: ${text}`);
}

/**
 * Marks a Spanish text that's translated later, where it's shown (labels in data
 * tables, options lists…). Returns it unchanged; it's only a marker for the checker.
 */
export const msg = (text: string) => text;

export type { Locale };
