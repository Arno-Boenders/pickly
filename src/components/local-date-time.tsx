"use client";

import { useSyncExternalStore } from "react";
import { useLocale } from "@/lib/i18n/client";
import { INTL_LOCALES } from "@/lib/i18n/config";

const subscribe = () => () => {};

function format(iso: string, locale: string | undefined, timeZone?: string): string {
  return new Date(iso).toLocaleString(locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone,
    timeZoneName: timeZone ? "short" : undefined,
  });
}

/**
 * Renders an instant in the visitor's own time zone. The server can't know
 * that zone, so it emits a UTC-labelled fallback which the browser replaces
 * on hydration — no mismatch warning, no effect.
 */
export function LocalDateTime({ iso }: { iso: string }) {
  // English keeps the browser's own format (US or UK); the others use theirs.
  const page = useLocale();
  const locale = page === "en" ? undefined : INTL_LOCALES[page];
  const text = useSyncExternalStore(
    subscribe,
    () => format(iso, locale),
    () => format(iso, locale, "UTC"),
  );
  return <time dateTime={iso}>{text}</time>;
}
