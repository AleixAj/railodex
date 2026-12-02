"use client";

import { createContext, useContext, useMemo } from "react";
import { DEFAULT_LOCALE, INTL_LOCALE, type Locale } from "./config";
import { makeT, type Messages } from "./translate";

const I18nContext = createContext<{ locale: Locale; messages: Messages }>({ locale: DEFAULT_LOCALE, messages: {} });

/** Set once in the root layout with the dictionary for the visitor's language. */
export function I18nProvider({
  locale,
  messages,
  children,
}: {
  locale: Locale;
  messages: Messages;
  children: React.ReactNode;
}) {
  const value = useMemo(() => ({ locale, messages }), [locale, messages]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/** t() for client components. */
export function useT() {
  const { locale, messages } = useContext(I18nContext);
  return useMemo(() => Object.assign(makeT(messages), { locale, intl: INTL_LOCALE[locale] }), [locale, messages]);
}
