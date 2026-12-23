"use client";

import { CalendarDays, Clock, Crown, ExternalLink, ImageIcon, MapPin } from "lucide-react";
import { mapsUrl, optionKind, optionLabel } from "@/lib/options";
import { useOptionDistance } from "@/components/vote/voter-location";
import { cn } from "@/lib/utils";
import type { OptionMetadata, PollOption } from "@/lib/types";
import { useDict, useLocale } from "@/lib/i18n/client";

const KIND_ICONS = {
  date: CalendarDays,
  time: Clock,
  place: MapPin,
  image: ImageIcon,
} as const;

/** The option's name, prefixed with a small icon for non-text kinds. */
export function OptionTitle({
  option,
  className,
}: {
  option: Pick<PollOption, "title" | "metadata">;
  className?: string;
}) {
  const kind = optionKind(option.metadata);
  const Icon = kind === "text" || kind === "image" ? null : KIND_ICONS[kind];
  const locale = useLocale();
  // A date option's stored title is the English date: show it in the page's language.
  const title = optionLabel(option, locale);
  return (
    <span className={cn("inline-flex items-center gap-1.5 font-medium", className)}>
      {Icon && <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />}
      <span className="min-w-0 break-words">{title}</span>
    </span>
  );
}

function stop(e: React.SyntheticEvent) {
  e.stopPropagation();
}

/**
 * The option's picture, when it has one. Image-kind options get a bigger
 * tile because the picture *is* the option; text options with an attached
 * image get a small thumbnail. `winner` overlays a crown.
 */
export function OptionThumb({
  option,
  winner = false,
  className,
}: {
  option: Pick<PollOption, "title" | "metadata">;
  winner?: boolean;
  className?: string;
}) {
  const winnerLabel = useDict().vote.winner;
  const url = option.metadata.imageUrl;
  if (!url) return null;
  const large = optionKind(option.metadata) === "image";
  return (
    <span className={cn("relative shrink-0", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={url}
        alt={option.title}
        className={cn("rounded-md object-cover", large ? "size-16" : "size-10")}
      />
      {winner && (
        <span
          className="absolute -top-2 -right-2 flex size-6 items-center justify-center rounded-full bg-highlight text-highlight-foreground shadow-sm ring-2 ring-surface"
          aria-label={winnerLabel}
        >
          <Crown className="size-3.5" />
        </span>
      )}
    </span>
  );
}

/** Secondary details under a title: image/price/link for text options, the
 * note for dates and times, address + distance + Maps link for places. */
export function OptionMeta({ title, metadata }: { title: string; metadata: OptionMetadata }) {
  const kind = optionKind(metadata);
  const address = kind === "place" ? metadata.address : undefined;
  const maps = kind === "place" ? mapsUrl(title, metadata) : null;
  const note = kind === "date" || kind === "time" ? metadata.note : undefined;
  const price = kind === "text" ? metadata.price : undefined;
  // Only ever set on the voting page, and only once the voter has shared
  // where they are (see VoterLocationProvider).
  const distance = useOptionDistance(metadata);
  const d = useDict().vote;

  if (!price && !metadata.url && !note && !address && !maps && !distance) return null;

  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
      {price && <span>{price}</span>}
      {note && <span>{note}</span>}
      {address && <span className="min-w-0 truncate">{address}</span>}
      {distance && <span className="whitespace-nowrap font-medium">{distance}</span>}
      {maps && (
        <a
          href={maps}
          data-track="Open in Maps"
          target="_blank"
          rel="noopener noreferrer"
          onClick={stop}
          onPointerDown={stop}
          className="inline-flex items-center gap-0.5 underline underline-offset-2 hover:text-foreground"
        >
          {d.maps} <ExternalLink className="size-3" />
        </a>
      )}
      {metadata.url && (
        <a
          href={metadata.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={stop}
          onPointerDown={stop}
          className="inline-flex items-center gap-0.5 underline underline-offset-2 hover:text-foreground"
        >
          {d.link} <ExternalLink className="size-3" />
        </a>
      )}
    </div>
  );
}
