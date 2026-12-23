import Link from "next/link";
import {
  CalendarCheck,
  CalendarDays,
  Clock,
  Image as ImageIcon,
  Layers,
  ListChecks,
  ListOrdered,
  MapPin,
  Star,
  Type,
} from "lucide-react";
import { StarterOptionChips } from "@/components/starter-option-chips";
import type { ResolvedStarter } from "@/lib/starters";
import type { OptionKind, PollType } from "@/lib/types";
import { localePath, type Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";

const KIND_ICONS: Record<OptionKind, typeof Type> = {
  text: Type,
  date: CalendarDays,
  time: Clock,
  place: MapPin,
  image: ImageIcon,
};

const STYLE_ICONS: Record<PollType, typeof Type> = {
  ranked: ListOrdered,
  score: Star,
  swipe: Layers,
  multi: ListChecks,
  availability: CalendarCheck,
};

/** One built-in template. The whole card opens it on the create page. */
export function StarterCard({
  starter,
  dict,
  locale,
}: {
  starter: ResolvedStarter;
  dict: Dictionary;
  locale: Locale;
}) {
  const KindIcon = KIND_ICONS[starter.kind];
  const styleLabel = dict.pollTypes[starter.template.pollType].label;
  const StyleIcon = STYLE_ICONS[starter.template.pollType];

  return (
    <div className="relative flex h-full flex-col rounded-xl border border-border bg-surface p-4 shadow-[var(--shadow-raised)] transition-[border-color,box-shadow,translate] duration-200 ease-out-quint hover:-translate-y-0.5 hover:border-foreground/30 hover:shadow-[var(--shadow-float)]">
      <div className="flex items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary-wash text-primary-strong dark:text-primary">
          <KindIcon className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="leading-tight font-semibold">
            {/* Stretched over the card, so the card is one big link. */}
            <Link
              href={localePath(locale, `/create?starter=${starter.id}`)}
              className="after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-primary"
            >
              {starter.name}
            </Link>
          </h3>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-muted-foreground">
            <StyleIcon className="size-3" aria-hidden /> {styleLabel}
          </p>
        </div>
      </div>
      {starter.blank ? (
        <p className="mt-3 text-xs text-muted-foreground">
          {starter.kind === "place" ? dict.templates.addPlaces : dict.templates.addOptions}
        </p>
      ) : (
        <StarterOptionChips id={starter.id} dated={starter.dated} />
      )}
    </div>
  );
}
