"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useDict, useFmt } from "@/lib/i18n/client";
import { Crown, Map as MapIcon } from "lucide-react";
import { countMapShown } from "@/components/analytics";
import { Button } from "@/components/ui/button";
import { MAP_STYLE_URL, loadMapLibre } from "@/lib/maplibre";
import type { PlacePin } from "@/lib/options";
import { cn } from "@/lib/utils";

/**
 * All the poll's picked places on one map, so voters can see how far apart
 * the options are. Collapsed by default, because MapLibre and its tiles are
 * only worth fetching once someone asks for them — the results page passes
 * `defaultOpen`, where seeing where the winner is *is* the point.
 */
export function PollMap({
  pins: pinsProp,
  winnerOptionIds,
  defaultOpen = false,
  className,
}: {
  pins: PlacePin[];
  /** Crowned on the map; empty or absent while nothing has won yet. */
  winnerOptionIds?: string[];
  defaultOpen?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const d = useDict().poll;
  const t = useFmt();
  // Keyed on the contents: a fresh array from the parent on every live vote
  // must not count as a change, or the map would be rebuilt constantly.
  const pinKey = JSON.stringify(pinsProp);
  const pins = useMemo(() => JSON.parse(pinKey) as PlacePin[], [pinKey]);
  const winnerKey = (winnerOptionIds ?? []).join(",");
  const winners = useMemo(
    () => new Set(winnerKey ? winnerKey.split(",") : []),
    [winnerKey],
  );

  if (pins.length === 0) return null;

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {open ? (
        <MapCanvas pins={pins} winners={winners} onClose={() => setOpen(false)} />
      ) : (
        <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => setOpen(true)}>
          <MapIcon className="size-4" />
          {t(d.showOnMap, { count: pins.length })}
        </Button>
      )}
    </div>
  );
}

function MapCanvas({
  pins,
  winners,
  onClose,
}: {
  pins: PlacePin[];
  winners: Set<string>;
  onClose: () => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const d = useDict().poll;
  const winnerLabel = useDict().vote.winner;
  // Each pin's element by option id, so a changing winner restyles the pins
  // that are already on the map instead of rebuilding it.
  const pinEls = useRef(new Map<string, HTMLElement>());
  const winnersRef = useRef(winners);
  const [failed, setFailed] = useState(false);
  // Read inside MapLibre's own callbacks, where React state would be stale.
  const loadedRef = useRef(false);
  const setLoaded = (value: boolean) => {
    loadedRef.current = value;
  };

  useEffect(() => {
    let map: { remove: () => void } | null = null;
    let cancelled = false;

    (async () => {
      try {
        // Aliased so it doesn't shadow the global Map inside this scope.
        const { Map: MapLibre, Marker, LngLatBounds, NavigationControl } = await loadMapLibre();
        if (cancelled || !container.current) return;

        const instance = new MapLibre({
          container: container.current,
          style: MAP_STYLE_URL,
          // A lone pin gets a sensible zoom; several are framed by fitBounds below.
          center: [pins[0].lng, pins[0].lat],
          zoom: 13,
          attributionControl: false,
        });
        map = instance;
        instance.addControl(new NavigationControl({ showCompass: false }), "top-right");
        // Only a failure to come up at all is worth replacing the map for:
        // afterwards MapLibre reports things like one missing sprite icon
        // through the same event, and the map is perfectly usable.
        instance.on("load", () => {
          setLoaded(true);
          countMapShown("poll");
        });
        instance.on("error", (event) => {
          console.error("[map]", event.error?.message ?? event.type);
          setFailed((current) => current || !loadedRef.current);
        });

        pinEls.current.clear();
        for (const pin of pins) {
          const el = markerElement(pin);
          setCrown(el, winnersRef.current.has(pin.optionId));
          pinEls.current.set(pin.optionId, el);
          new Marker({ element: el }).setLngLat([pin.lng, pin.lat]).addTo(instance);
        }

        if (pins.length > 1) {
          const bounds = pins.reduce(
            (b, pin) => b.extend([pin.lng, pin.lat] as [number, number]),
            new LngLatBounds([pins[0].lng, pins[0].lat], [pins[0].lng, pins[0].lat]),
          );
          instance.fitBounds(bounds, { padding: 48, maxZoom: 15, animate: false });
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();

    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [pins]);

  // The map is built asynchronously, so this both seeds `winnersRef` for that
  // build and moves the crown afterwards, whenever the tally changes its mind.
  useEffect(() => {
    winnersRef.current = winners;
    for (const [optionId, el] of pinEls.current) setCrown(el, winners.has(optionId));
  }, [winners]);

  if (failed) {
    return (
      <p className="rounded-xl border border-border bg-surface p-3.5 text-xs text-muted-foreground">
        {d.mapFailed}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div
        ref={container}
        role="application"
        aria-label={d.mapLabel}
        className="h-64 w-full overflow-hidden rounded-lg border bg-muted sm:h-80"
      />
      <div className="flex items-start justify-between gap-3">
        <ol className="flex min-w-0 flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {pins.map((pin) => (
            <li key={pin.optionId} className="flex min-w-0 items-center gap-1">
              <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
                {pin.label}
              </span>
              <span className="truncate">{pin.title}</span>
              {winners.has(pin.optionId) && (
                <Crown className="size-3 shrink-0 text-highlight-ink" aria-label={winnerLabel} />
              )}
            </li>
          ))}
        </ol>
        <Button type="button" variant="ghost" size="sm" className="shrink-0" onClick={onClose}>
          {d.hideMap}
        </Button>
      </div>
      <p className="text-[10px] text-muted-foreground">
        © OpenStreetMap contributors · places from Overture Maps · tiles by OpenFreeMap
      </p>
    </div>
  );
}

/** Lucide's crown (v1.47.0), as markup because these markers are plain DOM
 * rather than React. Filled coral with a black edge, so it stays legible over
 * whatever the tiles happen to be showing. */
const CROWN_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" ' +
  'fill="currentColor" stroke="black" stroke-width="1.5" paint-order="stroke" aria-hidden="true">' +
  '<path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 ' +
  '.798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 ' +
  '.798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z"/></svg>';

/** A numbered pin matching the option's position in the list. `relative` so a
 * crown can be hung above it. */
function markerElement(pin: PlacePin): HTMLElement {
  const el = document.createElement("div");
  el.className =
    "relative flex size-6 items-center justify-center rounded-full border-2 border-background bg-primary text-[11px] font-semibold text-primary-foreground shadow";
  el.textContent = String(pin.label);
  el.title = pin.address ? `${pin.title}, ${pin.address}` : pin.title;
  return el;
}

/** Puts the crown on a winning pin, or takes it off again. Absolutely
 * positioned so the element stays 24px square and MapLibre keeps centring the
 * circle itself on the coordinates. */
function setCrown(el: HTMLElement, winner: boolean) {
  const current = el.querySelector("[data-crown]");
  if (winner === Boolean(current)) return;
  if (!winner) {
    current?.remove();
    return;
  }
  const crown = document.createElement("span");
  crown.dataset.crown = "";
  crown.className = "pointer-events-none absolute -top-4 left-1/2 -translate-x-1/2 text-highlight";
  crown.innerHTML = CROWN_SVG;
  el.appendChild(crown);
}
