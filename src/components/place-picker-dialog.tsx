"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Map as MapLibreMap, MapMouseEvent, Marker } from "maplibre-gl";
import { Loader2, MapPin, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { countMapShown } from "@/components/analytics";
import { PlaceSearch } from "@/components/place-search";
import { MAX_OPTIONS } from "@/lib/limits";
import { MAP_STYLE_URL, loadMapLibre } from "@/lib/maplibre";
import {
  MAX_NEARBY_SPAN,
  NEARBY_CATEGORIES,
  type LatLng,
  type NearbyCategory,
  type PlaceSuggestion,
} from "@/lib/places-shared";
import { cn } from "@/lib/utils";
import { useDict, useFmt, useTranslateError } from "@/lib/i18n/client";

/** Zoom at which the tiles start carrying labelled shops and restaurants,
 * so below it there is nothing to tap. */
const POI_ZOOM = 15;
const FALLBACK_VIEW = { center: [4.9, 50.9] as [number, number], zoom: 4 };

type Selected = PlaceSuggestion & { loading?: boolean };

/**
 * Picks poll options straight off the map: search for a place by name, tap a
 * restaurant, bar or shop drawn on the tiles, tap any other spot to name it by
 * reverse geocoding, or list everything of one category in view. All
 * OpenStreetMap plus our copy of Overture Maps places; no keys.
 */
export function PlacePickerDialog({
  near,
  capacity,
  onAdd,
}: {
  /** Where to open the map, when the form already knows a location. */
  near: LatLng | null;
  /** How many more places the poll has room for (20 options max). */
  capacity: number;
  onAdd: (place: PlaceSuggestion) => void;
}) {
  const d = useDict().placePicker;
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button type="button" variant="outline" size="sm" disabled={capacity === 0} />}
      >
        <MapPin className="size-3.5" />
        {d.open}
      </DialogTrigger>
      <DialogContent className="flex max-h-[90vh] flex-col gap-3 sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>{d.title}</DialogTitle>
          <DialogDescription>{d.body}</DialogDescription>
          {/* Google doesn't let its places be shown on other maps, so the
              tiles are open data and lag behind; search also covers our
              Overture Maps copy, which has far more. */}
          <p className="text-xs text-muted-foreground">{d.openData}</p>
        </DialogHeader>
        {open && (
          <PickerBody
            near={near}
            capacity={capacity}
            // Adding is the point of opening the map, so it closes again
            // afterwards; reopen it to pick another place.
            onAdd={(place) => {
              onAdd(place);
              setOpen(false);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function PickerBody({
  near,
  capacity,
  onAdd,
}: {
  near: LatLng | null;
  capacity: number;
  onAdd: (place: PlaceSuggestion) => void;
}) {
  const d = useDict().placePicker;
  const t = useFmt();
  const translateError = useTranslateError();
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<Marker[]>([]);
  // What the category chips last drew, so a tap near one of those pins
  // selects that exact place instead of reverse-geocoding the spot again.
  const resultsRef = useRef<PlaceSuggestion[]>([]);
  const selectedMarkerRef = useRef<Marker | null>(null);

  const [ready, setReadyState] = useState(false);
  // Read inside MapLibre's own callbacks, where React state would be stale.
  const readyRef = useRef(false);
  const setReady = (value: boolean) => {
    readyRef.current = value;
    setReadyState(value);
  };
  const [failed, setFailed] = useState(false);
  const [selected, setSelected] = useState<Selected | null>(null);
  const [category, setCategory] = useState<NearbyCategory | null>(null);
  const [query, setQuery] = useState("");
  // Searching biases toward what's on screen, so "albert heijn" finds the one
  // you're looking at rather than the first in the country.
  const [bias, setBias] = useState<LatLng | null>(near);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  /** Names a point: keeps the tapped POI's own name, fills in the address. */
  const describe = useCallback(async (at: LatLng, poi?: { name: string; kind?: string }) => {
    setSelected({
      id: `${at.lat},${at.lng}`,
      name: poi?.name ?? d.lookingUp,
      kind: poi?.kind,
      address: "",
      loading: true,
      ...at,
    });
    try {
      const res = await fetch(`/api/places/reverse?lat=${at.lat}&lng=${at.lng}`);
      const { place } = (await res.json()) as { place: PlaceSuggestion | null };
      setSelected((current) => {
        // A later tap already replaced this lookup.
        if (!current || current.lat !== at.lat || current.lng !== at.lng) return current;
        if (!place && !poi) {
          setNotice(d.nothingHere);
          return null;
        }
        return {
          ...current,
          name: poi?.name ?? place?.name ?? d.droppedPin,
          kind: poi?.kind ?? place?.kind,
          address: place?.address ?? "",
          loading: false,
        };
      });
    } catch {
      setSelected((current) => (current ? { ...current, loading: false } : current));
    }
  }, [d]);

  // Build the map once, when the dialog opens.
  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const { Map: MapLibre, NavigationControl } = await loadMapLibre();
        const at = near ?? (await fetchHere());
        if (cancelled || !container.current) return;

        const map = new MapLibre({
          container: container.current,
          style: MAP_STYLE_URL,
          center: at ? [at.lng, at.lat] : FALLBACK_VIEW.center,
          zoom: at ? 15 : FALLBACK_VIEW.zoom,
          attributionControl: false,
        });
        mapRef.current = map;
        map.addControl(new NavigationControl({ showCompass: false }), "top-right");
        // Once the map is up, MapLibre keeps reporting minor things (a
        // missing sprite icon, a tile that 404s) through the same event —
        // not a reason to take the map away.
        const captureCentre = () => {
          const centre = map.getCenter();
          setBias({ lat: centre.lat, lng: centre.lng });
        };
        map.on("load", () => {
          setReady(true);
          captureCentre();
          countMapShown("picker");
        });
        map.on("moveend", captureCentre);
        map.on("error", (event) => {
          console.error("[map]", event.error?.message ?? event.type);
          setFailed((current) => current || !readyRef.current);
        });

        // Every tap is resolved here, in one place: a pin drawn by the
        // category chips, then a POI in the tiles, then the bare spot.
        map.on("click", (event: MapMouseEvent) => {
          setNotice(null);

          const pin = pinAt(map, event, resultsRef.current);
          if (pin) {
            setSelected({ ...pin, loading: false });
            return;
          }

          const poi = poiAt(map, event);
          // A tapped POI reports its own coordinates; a bare tap uses the finger.
          const at = poi
            ? { lat: round(poi.lat), lng: round(poi.lng) }
            : { lat: round(event.lngLat.lat), lng: round(event.lngLat.lng) };
          void describe(at, poi ? { name: poi.name, kind: poi.kind } : undefined);
        });
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();

    return () => {
      cancelled = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [near, describe]);

  // Keep a pin under whatever is currently selected.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    selectedMarkerRef.current?.remove();
    selectedMarkerRef.current = null;
    if (!selected) return;

    let cancelled = false;
    void loadMapLibre().then(({ Marker }) => {
      if (cancelled || !mapRef.current) return;
      selectedMarkerRef.current = new Marker({ color: "#ef4444" })
        .setLngLat([selected.lng, selected.lat])
        .addTo(mapRef.current);
    });
    return () => {
      cancelled = true;
    };
  }, [selected, ready]);

  /** A search hit behaves like tapping that place: selected, and the map goes
   * to it so you can see what you're about to add. */
  function pickSearched(place: PlaceSuggestion) {
    setNotice(null);
    setQuery(place.name);
    setSelected({ ...place, loading: false });
    const map = mapRef.current;
    map?.easeTo({
      center: [place.lng, place.lat],
      zoom: Math.max(map.getZoom(), POI_ZOOM),
    });
  }

  async function showCategory(next: NearbyCategory) {
    const map = mapRef.current;
    if (!map) return;
    setCategory(next);
    setNotice(null);
    setBusy(true);
    try {
      const b = map.getBounds();
      if (b.getNorth() - b.getSouth() > MAX_NEARBY_SPAN || b.getEast() - b.getWest() > MAX_NEARBY_SPAN) {
        setNotice(d.bigArea);
        return;
      }
      const bbox = [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()].join(",");
      const res = await fetch(`/api/places/nearby?category=${next}&bbox=${bbox}`);
      const { places, error } = (await res.json()) as { places: PlaceSuggestion[]; error?: string };
      if (error) {
        setNotice(error === "zoom-in" ? d.zoomIn : translateError(error));
        return;
      }
      if (places.length === 0) {
        setNotice(d.nothingOfKind);
      }
      await drawResults(places);
    } catch {
      setNotice(d.searchFailed);
    } finally {
      setBusy(false);
    }
  }

  async function drawResults(places: PlaceSuggestion[]) {
    const map = mapRef.current;
    if (!map) return;
    const { Marker } = await loadMapLibre();
    for (const marker of markersRef.current) marker.remove();
    resultsRef.current = places;
    markersRef.current = places.map((place) => {
      const el = document.createElement("div");
      // Purely decorative: the map's own click handler resolves taps, so
      // the pins must not swallow them.
      el.className = "pointer-events-none size-4 rounded-full border-2 border-white bg-sky-500 shadow";
      el.title = place.name;
      return new Marker({ element: el }).setLngLat([place.lng, place.lat]).addTo(map);
    });
  }

  function add() {
    if (!selected || capacity === 0) return;
    // No need to clear the selection: onAdd closes the dialog, which unmounts
    // this whole body along with the map.
    onAdd(selected);
  }

  if (failed) {
    return (
      <p className="rounded-xl border border-border bg-surface p-4 shadow-[var(--shadow-raised)] text-sm text-muted-foreground">
        {d.mapFailed}
      </p>
    );
  }

  return (
    <div className="flex min-h-0 flex-col gap-3">
      {/* z-30 so the suggestion list sits above the map and its controls. */}
      <div className="flex">
        <PlaceSearch
          near={bias}
          placeholder={d.search}
          aria-label={d.searchLabel}
          value={query}
          onChange={setQuery}
          onPick={pickSearched}
          className="z-30"
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {NEARBY_CATEGORIES.map((c) => (
          <Button
            key={c.value}
            type="button"
            size="sm"
            variant={category === c.value ? "default" : "outline"}
            disabled={!ready || busy}
            onClick={() => showCategory(c.value)}
          >
            {busy && category === c.value && <Loader2 className="size-3.5 animate-spin" />}
            {d.categories[c.value]}
          </Button>
        ))}
      </div>

      <div className="relative">
        <div
          ref={container}
          role="application"
          aria-label={d.mapLabel}
          className="h-[45vh] w-full overflow-hidden rounded-lg border bg-muted sm:h-[55vh]"
        />
        {!ready && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
          </div>
        )}
      </div>

      {notice && <p className="text-xs text-muted-foreground">{notice}</p>}

      {selected ? (
        <div className="flex items-center gap-3 rounded-xl border border-border bg-surface p-3.5">
          <MapPin className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-sm font-medium">{selected.name}</span>
            <span className="truncate text-xs text-muted-foreground">
              {selected.loading ? d.lookingUpAddress : selected.address || d.noAddress}
              {selected.kind && !selected.loading ? ` · ${selected.kind}` : ""}
            </span>
          </div>
          <Button type="button" size="sm" onClick={add} disabled={selected.loading || capacity === 0}>
            <Plus className="size-3.5" />
            {d.add}
          </Button>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          {t(d.tapHint, { zoom: POI_ZOOM })}
        </p>
      )}

      {capacity === 0 && (
        <p className="text-xs text-muted-foreground">
          {t(d.full, { max: MAX_OPTIONS })}
        </p>
      )}

      <p className={cn("text-[10px] text-muted-foreground")}>
        © OpenStreetMap contributors · places from Overture Maps · tiles by OpenFreeMap · search by Photon and Overpass
      </p>
    </div>
  );
}

/** The category-search pin under a tap, within a finger's width. */
function pinAt(map: MapLibreMap, event: MapMouseEvent, places: PlaceSuggestion[]): PlaceSuggestion | null {
  let best: { place: PlaceSuggestion; distance: number } | null = null;
  for (const place of places) {
    const at = map.project([place.lng, place.lat]);
    const distance = Math.hypot(at.x - event.point.x, at.y - event.point.y);
    if (distance <= 14 && (!best || distance < best.distance)) best = { place, distance };
  }
  return best?.place ?? null;
}

/** The labelled shop/restaurant/attraction under a tap, if there is one. */
function poiAt(map: MapLibreMap, event: MapMouseEvent): { name: string; kind?: string; lat: number; lng: number } | null {
  if (map.getZoom() < POI_ZOOM) return null;
  const { x, y } = event.point;
  // A few pixels of slack: map labels are small targets on a phone.
  const features = map.queryRenderedFeatures([
    [x - 8, y - 8],
    [x + 8, y + 8],
  ]);
  for (const feature of features) {
    const name = feature.properties?.name;
    if (feature.sourceLayer !== "poi" || typeof name !== "string" || !name) continue;
    if (feature.geometry.type !== "Point") continue;
    const [lng, lat] = feature.geometry.coordinates;
    const subclass = feature.properties?.subclass;
    return {
      name,
      kind: typeof subclass === "string" ? subclass.replace(/_/g, " ") : undefined,
      lat,
      lng,
    };
  }
  return null;
}

async function fetchHere(): Promise<LatLng | null> {
  try {
    const res = await fetch("/api/places/here");
    const { at } = (await res.json()) as { at: LatLng | null };
    return at;
  } catch {
    return null;
  }
}

function round(n: number): number {
  return Math.round(n * 1e5) / 1e5;
}
