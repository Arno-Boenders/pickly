"use client";

import { createContext, useContext, type ReactNode } from "react";
import { DEFAULT_LOCALE, localePath, type Locale } from "./config";
import { fmt } from "./format";
import { translateError } from "./errors";
import type { Dictionary } from "./dictionaries/en";

const I18nContext = createContext<{ locale: Locale; dict: Dictionary } | null>(null);

/** Set once in the root layout with the page's language and its strings. */
export function I18nProvider({ locale, dict, children }: { locale: Locale; dict: Dictionary; children: ReactNode }) {
  return <I18nContext.Provider value={{ locale, dict }}>{children}</I18nContext.Provider>;
}

function useI18n() {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useDict needs the I18nProvider from the root layout");
  return value;
}

export function useDict(): Dictionary {
  return useI18n().dict;
}

export function useLocale(): Locale {
  return useContext(I18nContext)?.locale ?? DEFAULT_LOCALE;
}

/** fmt() in the page's language: `t(d.vote.count, { count: 3 })`. */
export function useFmt() {
  const locale = useLocale();
  return (template: string, values?: Record<string, string | number>) => fmt(template, values, locale);
}

/** A site path in the page's language: "/pricing" → "/nl/pricing". */
export function useLocalePath() {
  const locale = useLocale();
  return (path: string) => localePath(locale, path);
}

/** A Server Action or validation message in the page's language. */
export function useTranslateError() {
  const locale = useLocale();
  return (message: string) => translateError(locale, message);
}
