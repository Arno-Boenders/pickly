import type { OptionKind, OptionMetadata } from "@/lib/types";
import { INTL_LOCALES, type Locale } from "@/lib/i18n/config";

/** Pure helpers shared by the create form, server action, and vote/result UIs. */

export const OPTION_KINDS: { value: OptionKind; label: string }[] = [
  { value: "text", label: "Text" },
  { value: "date", label: "Date" },
  { value: "time", label: "Time" },
  { value: "place", label: "Place" },
  { value: "image", label: "Image" },
];

export function optionKind(metadata: OptionMetadata): OptionKind {
  return metadata.kind ?? "text";
}

/** "Sat 26 Sep" ("za 26 sep", "sam. 26 sept.") — the year is only added
 * when it isn't the current one. English stays in this exact form: it is
 * also the stored title of a date option. */
export function formatDate(isoDate: string, locale: Locale = "en"): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  if (locale !== "en") {
    const thisYear = d.getUTCFullYear() === new Date().getFullYear();
    return d.toLocaleDateString(INTL_LOCALES[locale], {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: thisYear ? undefined : "numeric",
      timeZone: "UTC",
    });
  }
  const weekday = d.toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
  const month = d.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });
  const year = d.getUTCFullYear();
  const suffix = year === new Date().getFullYear() ? "" : ` ${year}`;
  return `${weekday} ${d.getUTCDate()} ${month}${suffix}`;
}

export function formatDateTime(isoDate: string, time?: string, locale: Locale = "en"): string {
  return time ? `${formatDate(isoDate, locale)} · ${time}` : formatDate(isoDate, locale);
}

/** How an option is called in the page's language. A date option's stored
 * title is the English date, so other languages format it again. */
export function optionLabel(option: { title: string; metadata: OptionMetadata }, locale: Locale): string {
  const { kind, date, time } = option.metadata;
  return kind === "date" && date && locale !== "en" ? formatDateTime(date, time, locale) : option.title;
}

/**
 * Positions of date options that repeat another one's day and time — most
 * often the same day picked twice without a time, which voters can't tell
 * apart. Every copy is included, not just the later ones. Options of other
 * kinds, or with no date yet, are never counted.
 */
export function duplicateDateIndexes(
  options: { kind?: string; date?: string; time?: string }[],
): Set<number> {
  const seen = new Map<string, number[]>();
  options.forEach((o, i) => {
    if (o.kind !== "date" || !o.date) return;
    const key = `${o.date} ${o.time ?? ""}`;
    seen.set(key, [...(seen.get(key) ?? []), i]);
  });
  return new Set([...seen.values()].filter((at) => at.length > 1).flat());
}

/**
 * What `toOptionRow` reads, spelled out so it fits both a create-form option
 * (`OptionInput`) and the narrower thing a voter may suggest, without either
 * schema's exact output type leaking in here.
 */
export type OptionRowInput =
  | { kind: "text"; title: string; url?: string; imageUrl?: string; price?: string }
  | { kind: "date"; date: string; time?: string; note?: string }
  | { kind: "time"; time: string; note?: string }
  | {
      kind: "place";
      title: string;
      address?: string;
      url?: string;
      lat?: number | null;
      lng?: number | null;
    }
  | { kind: "image"; imageUrl: string; title?: string };

/** Every option needs a stored title (results are tallied by it); date and
 * time options derive theirs from the picked value. Shared by poll creation
 * and by approving a voter's suggestion, so both store the same shapes. */
export function toOptionRow(
  option: OptionRowInput,
  index: number,
): { title: string; metadata: OptionMetadata } {
  switch (option.kind) {
    case "image":
      return {
        title: option.title ?? `Image ${index + 1}`,
        metadata: { kind: "image", imageUrl: option.imageUrl },
      };
    case "date":
      return {
        title: formatDateTime(option.date, option.time),
        metadata: { kind: "date", date: option.date, time: option.time, note: option.note },
      };
    case "time":
      return {
        title: option.time,
        metadata: { kind: "time", time: option.time, note: option.note },
      };
    case "place":
      return {
        title: option.title,
        metadata: {
          kind: "place",
          address: option.address,
          url: option.url,
          lat: option.lat ?? undefined,
          lng: option.lng ?? undefined,
        },
      };
    default:
      return {
        title: option.title,
        metadata: {
          kind: "text",
          url: option.url,
          imageUrl: option.imageUrl,
          price: option.price,
        },
      };
  }
}

/** The reverse of `toOptionRow`: what the create form would have sent to
 * store this option. Used to save an existing poll as a template. */
export function fromOptionRow(
  option: { title: string; metadata: OptionMetadata },
  index: number,
): OptionRowInput {
  const m = option.metadata;
  switch (optionKind(m)) {
    case "image":
      return {
        kind: "image",
        imageUrl: m.imageUrl ?? "",
        // Drop the "Image N" stand-in so it doesn't become a real caption.
        title: option.title === `Image ${index + 1}` ? undefined : option.title,
      };
    case "date":
      return { kind: "date", date: m.date ?? "", time: m.time, note: m.note };
    case "time":
      return { kind: "time", time: m.time ?? option.title, note: m.note };
    case "place":
      return {
        kind: "place",
        title: option.title,
        address: m.address,
        url: m.url,
        lat: m.lat ?? null,
        lng: m.lng ?? null,
      };
    default:
      return { kind: "text", title: option.title, url: m.url, imageUrl: m.imageUrl, price: m.price };
  }
}

/** jsonb round-trips `undefined` as nothing, but strip it anyway so stored
 * metadata only ever contains the fields that were actually set. */
export function compactMetadata(metadata: OptionMetadata): OptionMetadata {
  return Object.fromEntries(
    Object.entries(metadata).filter(([, v]) => v !== undefined),
  ) as OptionMetadata;
}

export type PlacePin = {
  optionId: string;
  /** The number on the pin: the option's position in the poll while voting,
   * or its standing once there are results to show. */
  label: number;
  title: string;
  address?: string;
  lat: number;
  lng: number;
};

/**
 * The place options that were picked from search, numbered 1, 2, 3… in poll
 * order — which is what voters see next to the options they're voting on.
 * Options typed by hand have no coordinates and simply don't appear.
 *
 * Pass `labels` (option id → number) on the results page to number the pins by
 * standing instead, so the winner is pin 1 and the pins match the bars. Those
 * numbers can have gaps, because an option with no coordinates still takes up a
 * place in the standings.
 */
export function placePins(
  options: { id: string; title: string; metadata: OptionMetadata }[],
  labels?: Map<string, number>,
): PlacePin[] {
  const pins: PlacePin[] = [];
  options.forEach((option, index) => {
    const { lat, lng, address } = option.metadata;
    if (optionKind(option.metadata) !== "place" || lat == null || lng == null) return;
    pins.push({
      optionId: option.id,
      label: labels?.get(option.id) ?? index + 1,
      title: option.title,
      address,
      lat,
      lng,
    });
  });
  return labels ? pins.sort((a, b) => a.label - b.label) : pins;
}

/** Google Maps opens the native app on phones, which is why the link still
 * points there even though search runs on OpenStreetMap. With an address the
 * link searches for "name, address", which lands on the place's own Google
 * listing (reviews, opening hours, directions); a place with only
 * coordinates pins the exact spot instead. */
export function mapsUrl(
  title: string,
  metadata: Pick<OptionMetadata, "address" | "lat" | "lng">,
): string | null {
  const name = title.trim();
  const address = metadata.address?.trim();
  const query = address
    ? name && !address.toLowerCase().includes(name.toLowerCase())
      ? `${name}, ${address}`
      : address
    : metadata.lat != null && metadata.lng != null
      ? `${metadata.lat},${metadata.lng}`
      : null;
  if (!query) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
