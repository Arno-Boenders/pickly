"use client";

import { useSyncExternalStore } from "react";
import { formatDate } from "@/lib/options";
import type { OptionInput } from "@/lib/schemas";
import { getStarter, type StarterId } from "@/lib/starters";
import { useDict, useFmt, useLocale } from "@/lib/i18n/client";
import type { Locale } from "@/lib/i18n/config";

/** How many options a card shows before "+N more". */
const PREVIEW = 4;

function optionLabel(o: OptionInput, locale: Locale): string {
  switch (o.kind) {
    case "date":
      return formatDate(o.date, locale);
    case "time":
      return o.time;
    default:
      return o.title ?? "";
  }
}

const noop = () => () => {};

/**
 * A starter's first few options. Cards sit on prerendered pages, so options
 * that depend on today's date (the next weekends) are worked out in the
 * browser; the HTML from the build would show the build day's dates.
 */
export function StarterOptionChips({ id, dated }: { id: StarterId; dated: boolean }) {
  const inBrowser = useSyncExternalStore(noop, () => true, () => false);
  const locale = useLocale();
  const d = useDict().starters;
  const t = useFmt();
  const starter = getStarter(id, undefined, locale);
  if (!starter || starter.blank || (dated && !inBrowser)) return null;
  const labels = starter.template.options.map((o) => optionLabel(o, locale));

  return (
    <ul className="mt-3 flex flex-wrap gap-1.5" aria-label={d.options}>
      {labels.slice(0, PREVIEW).map((label) => (
        <li key={label} className="rounded-sm bg-muted px-2 py-1 text-xs font-medium tabular-nums">
          {label}
        </li>
      ))}
      {labels.length > PREVIEW && (
        <li className="px-1 py-1 text-xs text-muted-foreground">{t(d.more, { count: labels.length - PREVIEW })}</li>
      )}
    </ul>
  );
}
