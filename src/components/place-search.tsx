"use client";

import { useEffect, useId, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { Input } from "@/components/ui/input";
import type { LatLng, PlaceSuggestion } from "@/lib/places-shared";
import { cn } from "@/lib/utils";

const DEBOUNCE_MS = 300;
const MIN_CHARS = 2;

/**
 * A place-name input with search suggestions from /api/places. Typing works
 * exactly like a plain input (free text stays valid); picking a suggestion
 * also reports its address and coordinates so the option gets a precise
 * map pin. `near` biases suggestions toward a point (e.g. a place already
 * picked in the same form).
 */
export function PlaceSearch({
  value,
  onChange,
  onPick,
  near,
  placeholder,
  "aria-label": ariaLabel,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  onPick: (place: PlaceSuggestion) => void;
  near?: LatLng | null;
  placeholder?: string;
  "aria-label"?: string;
  className?: string;
}) {
  const listId = useId();
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  // Only search for what the user typed (and enough of it), never for a
  // value set by onPick.
  const [query, setQuery] = useState<string | null>(null);
  const latest = useRef(0);

  useEffect(() => {
    if (query === null) return;
    const q = query;
    const requestId = ++latest.current;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q });
        if (near) params.set("near", `${near.lat},${near.lng}`);
        const res = await fetch(`/api/places?${params}`, { signal: controller.signal });
        const body = (await res.json()) as { places?: PlaceSuggestion[] };
        // Ignore responses that arrive after a newer keystroke.
        if (requestId !== latest.current) return;
        setSuggestions(body.places ?? []);
        setActive(-1);
        setOpen(true);
      } catch {
        // Aborted or offline: keep whatever the user typed, no suggestions.
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // `near` only changes between searches (picking a place clears `query`),
    // so listing it here re-runs nothing that isn't already idle.
  }, [query, near]);

  function pick(place: PlaceSuggestion) {
    setQuery(null);
    setSuggestions([]);
    setOpen(false);
    onPick(place);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!open || suggestions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (i + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (i <= 0 ? suggestions.length - 1 : i - 1));
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      pick(suggestions[active]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  const showList = open && suggestions.length > 0;

  return (
    <div className={cn("relative min-w-0 flex-1", className)}>
      <Input
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined}
        aria-label={ariaLabel}
        placeholder={placeholder}
        value={value}
        maxLength={200}
        autoComplete="off"
        onChange={(e) => {
          onChange(e.target.value);
          const q = e.target.value.trim();
          if (q.length >= MIN_CHARS) {
            setQuery(q);
          } else {
            setQuery(null);
            setSuggestions([]);
            setOpen(false);
          }
        }}
        onFocus={() => suggestions.length > 0 && setOpen(true)}
        // Delay so a click on a suggestion registers before the list unmounts.
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKeyDown}
      />
      {showList && (
        <ul
          id={listId}
          role="listbox"
          className="absolute top-full right-0 left-0 z-20 mt-1 max-h-64 overflow-auto rounded-lg border bg-popover p-1 text-popover-foreground shadow-[var(--shadow-float)]"
        >
          {suggestions.map((place, i) => (
            <li
              key={place.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(place)}
              onMouseEnter={() => setActive(i)}
              className={cn(
                "flex cursor-pointer items-start gap-2 rounded-md px-2 py-1.5 text-sm",
                i === active && "bg-accent text-accent-foreground",
              )}
            >
              <MapPin className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
              <span className="min-w-0">
                <span className="block truncate">
                  <span className="font-medium">{place.name}</span>
                  {place.kind && <span className="ml-1.5 text-xs text-muted-foreground">{place.kind}</span>}
                </span>
                {place.address && (
                  <span className="block truncate text-xs text-muted-foreground">{place.address}</span>
                )}
              </span>
            </li>
          ))}
          <li className="px-2 pt-1 pb-0.5 text-[10px] text-muted-foreground">
            Search data © OpenStreetMap contributors
          </li>
        </ul>
      )}
    </div>
  );
}
