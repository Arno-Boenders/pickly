/**
 * Types and constants shared by the place search's server code and the
 * components that render it. Kept apart from `places.ts` because that
 * module is `server-only` — a client component importing a value from it
 * (not just a type) would break the build.
 */

export type LatLng = { lat: number; lng: number };

export type PlaceSuggestion = {
  /** Stable key for React lists; not persisted. */
  id: string;
  name: string;
  /** "museum", "tram stop" — disambiguates same-named results; may be absent. */
  kind?: string;
  /** "Street 1, 1234 AB City, Country" — whatever parts are known. */
  address: string;
  lat: number;
  lng: number;
};

export const PLACE_QUERY_MIN = 2;
export const PLACE_QUERY_MAX = 120;

/** The categories the map picker offers: the `chip` column of our places
 * table, and the OpenStreetMap tags used where we have no places loaded. */
export const NEARBY_CATEGORIES = [
  { value: "restaurant", label: "Restaurants", tags: '["amenity"~"^(restaurant|fast_food)$"]' },
  { value: "bar", label: "Bars & pubs", tags: '["amenity"~"^(bar|pub|biergarten)$"]' },
  { value: "cafe", label: "Caf\u00e9s", tags: '["amenity"="cafe"]' },
  {
    value: "sport",
    label: "Sport",
    tags: '["leisure"~"^(fitness_centre|sports_centre|swimming_pool|bowling_alley)$"]',
  },
  { value: "activity", label: "Things to do", tags: '["tourism"~"^(museum|attraction|gallery|zoo|theme_park)$"]' },
] as const;

export type NearbyCategory = (typeof NEARBY_CATEGORIES)[number]["value"];

/** Overpass refuses to answer for huge areas, and a poll about "where to
 * eat" is a neighbourhood question anyway. Roughly 15 km per side. */
export const MAX_NEARBY_SPAN = 0.15;

export type BoundingBox = { south: number; west: number; north: number; east: number };

/** Great-circle distance in kilometres. Straight-line, not travel distance:
 * it answers "is this one nearby or across town?", which is what a voter
 * comparing places on a list wants to know. */
export function distanceKm(from: LatLng, to: LatLng): number {
  const earthRadiusKm = 6371;
  const toRadians = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRadians(to.lat - from.lat);
  const dLng = toRadians(to.lng - from.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(from.lat)) * Math.cos(toRadians(to.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * earthRadiusKm * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** "460 m away" · "2.1 km away" · "12 km away". Rounded coarsely on purpose —
 * the browser's own position is only accurate to tens of metres, so more
 * digits would be invented precision. */
export function formatDistance(
  km: number,
  words: { metresAway: string; kmAway: string } = { metresAway: "{n} m away", kmAway: "{n} km away" },
  intlLocale = "en-GB",
): string {
  const number = (n: number, digits: number) =>
    n.toLocaleString(intlLocale, { minimumFractionDigits: digits, maximumFractionDigits: digits });
  if (km < 1) return words.metresAway.replace("{n}", String(Math.round(km * 100) * 10));
  return words.kmAway.replace("{n}", km < 10 ? number(km, 1) : number(Math.round(km), 0));
}
