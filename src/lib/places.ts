import "server-only";

import { type SQL, sql } from "drizzle-orm";
import { getDb } from "@/db";
import {
  type BoundingBox,
  distanceKm,
  type LatLng,
  NEARBY_CATEGORIES,
  type NearbyCategory,
  type PlaceSuggestion,
} from "@/lib/places-shared";

export * from "@/lib/places-shared";

/**
 * Place search reads two sources. Our own `places` table holds Overture Maps
 * places (loaded per country by scripts/load-places.py), which has many
 * restaurants, bars and gyms that OpenStreetMap lacks. Photon
 * (photon.komoot.io), a free OpenStreetMap geocoder, adds towns, streets and
 * places in countries we haven't loaded. Photon needs no key; its fair-use
 * policy asks for an identifying User-Agent and moderate traffic, which the
 * route handler's rate limit and fetch cache take care of.
 */

/** Both Photon and Overpass are donation-funded and ask callers to identify
 * themselves so they can get in touch before blocking anyone. */
const USER_AGENT = { "User-Agent": "Pickly (group-decision-maker; place picker)" };

type PhotonProperties = {
  osm_type?: string;
  osm_id?: number;
  osm_key?: string;
  osm_value?: string;
  name?: string;
  housenumber?: string;
  street?: string;
  postcode?: string;
  city?: string;
  district?: string;
  state?: string;
  country?: string;
};

type PhotonFeature = {
  properties: PhotonProperties;
  geometry?: { coordinates?: [number, number] };
};

/**
 * `near` nudges results toward a point: a poll about "where to eat" wants
 * the Delhaize around the corner, not the one in Antwerp. Specific queries
 * ("rijksmuseum") still find the far-away match — the bias reorders, it
 * doesn't filter.
 */
export async function searchPlaces(query: string, near?: LatLng): Promise<PlaceSuggestion[]> {
  const [stored, photon] = await Promise.allSettled([searchStoredPlaces(query, near), searchPhoton(query, near)]);
  if (stored.status === "rejected") console.error("[places] stored search failed", stored.reason);
  if (stored.status === "rejected" && photon.status === "rejected") throw photon.reason;

  const results: PlaceSuggestion[] = [];
  for (const place of [
    ...(stored.status === "fulfilled" ? stored.value : []),
    ...(photon.status === "fulfilled" ? photon.value : []),
  ]) {
    // The same venue in both sources: keep the first (Overture's) one.
    if (results.some((r) => isSamePlace(r, place))) continue;
    results.push(place);
  }
  // An exact name ("merchtem" → the town) beats places that merely contain it.
  const wanted = normalizeSearch(query);
  const exact = (p: PlaceSuggestion) => (normalizeSearch(p.name) === wanted ? 0 : 1);
  return results.sort((a, b) => exact(a) - exact(b)).slice(0, 6);
}

/** Same name (ignoring case and accents) within about 300 m. */
function isSamePlace(a: PlaceSuggestion, b: PlaceSuggestion): boolean {
  return normalizeSearch(a.name) === normalizeSearch(b.name) && distanceKm(a, b) < 0.3;
}

/** Lowercase, no accents, words separated by single spaces. Keep in step
 * with the `search` column built in scripts/load-places.py. */
function normalizeSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

type StoredPlace = {
  id: string;
  name: string;
  category: string | null;
  street: string | null;
  postcode: string | null;
  city: string | null;
  country: string;
  lat: number;
  lng: number;
};

const STORED_COLUMNS = sql`id, name, category, street, postcode, city, country, lat, lng`;

/**
 * Every word must appear in the place's name, street or town, and the first
 * one in its name, so "merchtem" finds places called "… Merchtem" rather
 * than everything in town. Up to three, nearest first when we know where
 * the person is; Photon fills the rest with towns and streets.
 */
async function searchStoredPlaces(query: string, near?: LatLng): Promise<PlaceSuggestion[]> {
  // The trigram index only helps from three letters on: a shorter word would
  // scan the whole table, so those are left to Photon.
  const words = normalizeSearch(query).split(" ").filter((word) => word.length >= 3).slice(0, 6);
  if (words.length === 0) return [];

  const matches = sql.join(
    words.map((word) => sql`search LIKE ${`%${word}%`}`),
    sql` AND `,
  );
  // The name is the start of `search`, so the first word is in the name when
  // it's found within the name's length.
  const inName = sql`strpos(search, ${words[0]}) BETWEEN 1 AND char_length(name)`;
  // "loos" → "Loos" before "Footloose".
  const order: SQL[] = [sql`(search LIKE ${`${words[0]}%`}) DESC`];
  if (near) order.push(sql`${distanceSquared(near)} ASC`);
  order.push(sql`confidence DESC`);

  const { rows } = await getDb().execute<StoredPlace>(sql`
    SELECT ${STORED_COLUMNS} FROM places
    WHERE ${matches} AND ${inName}
    ORDER BY ${sql.join(order, sql`, `)}
    LIMIT 3
  `);
  return rows.map(storedSuggestion);
}

/** Squared distance in degrees, longitude scaled for latitude; fine for ordering. */
function distanceSquared(at: LatLng): SQL {
  const scale = Math.cos((at.lat * Math.PI) / 180);
  return sql`(power(lat - ${at.lat}, 2) + power((lng - ${at.lng}) * ${scale}, 2))`;
}

const countryNames = new Intl.DisplayNames(["en"], { type: "region" });

function storedSuggestion(place: StoredPlace): PlaceSuggestion {
  const cityLine = [place.postcode, place.city].filter(Boolean).join(" ");
  return {
    id: `overture:${place.id}`,
    name: place.name,
    kind: place.category?.replace(/_/g, " "),
    address: [place.street, cityLine, countryNames.of(place.country)].filter(Boolean).join(", "),
    lat: round(place.lat),
    lng: round(place.lng),
  };
}

async function searchPhoton(query: string, near?: LatLng): Promise<PlaceSuggestion[]> {
  const url = new URL("https://photon.komoot.io/api/");
  url.searchParams.set("q", query);
  url.searchParams.set("limit", "8");
  url.searchParams.set("lang", "en");
  if (near) {
    // One decimal (~10 km) is bias enough and lets nearby users share cache entries.
    url.searchParams.set("lat", near.lat.toFixed(1));
    url.searchParams.set("lon", near.lng.toFixed(1));
    url.searchParams.set("zoom", "12");
    url.searchParams.set("location_bias_scale", "0.4");
  }

  // Repeated queries ("amsterdam", "rijks…") hit the Data Cache instead of Photon.
  const res = await fetch(url, { headers: USER_AGENT, next: { revalidate: 60 * 60 * 24 } });
  if (!res.ok) throw new Error(`Photon responded ${res.status}`);

  const body = (await res.json()) as { features?: PhotonFeature[] };
  const seen = new Set<string>();
  const suggestions: PlaceSuggestion[] = [];

  for (const feature of body.features ?? []) {
    const suggestion = toSuggestion(feature);
    if (!suggestion) continue;
    // Photon often returns the same venue as several OSM objects (building,
    // entrance, tram stop); one row per name + address is enough.
    const key = `${suggestion.name}|${suggestion.address}`.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    suggestions.push(suggestion);
    if (suggestions.length === 5) break;
  }
  return suggestions;
}

function toSuggestion(feature: PhotonFeature): PlaceSuggestion | null {
  const p = feature.properties;
  const [lng, lat] = feature.geometry?.coordinates ?? [];
  if (typeof lat !== "number" || typeof lng !== "number") return null;

  const streetLine = p.street ? [p.street, p.housenumber].filter(Boolean).join(" ") : undefined;
  const cityLine = [p.postcode, p.city ?? p.district ?? p.state].filter(Boolean).join(" ");
  const name = p.name ?? streetLine ?? cityLine;
  if (!name) return null;

  // Don't repeat the name when Photon's "name" is the city or street itself.
  const parts = [streetLine, cityLine, p.country].filter((part) => part && part !== name);
  return {
    id: `${p.osm_type ?? "?"}${p.osm_id ?? `${lat},${lng}`}`,
    name,
    kind: kindLabel(p),
    address: parts.join(", "),
    lat: round(lat),
    lng: round(lng),
  };
}

/** OSM tags that say something a voter can't tell from the address; skipped
 * for generic ones (`place=city`, `building=yes`, `highway=residential`). */
const OPAQUE_KEYS = new Set(["place", "boundary", "highway", "building", "landuse", "natural"]);
function kindLabel(p: PhotonProperties): string | undefined {
  if (!p.osm_key || !p.osm_value || OPAQUE_KEYS.has(p.osm_key) || p.osm_value === "yes") return undefined;
  return p.osm_value.replace(/_/g, " ");
}

/**
 * Names the spot a voter tapped on the map. Photon's reverse endpoint
 * returns the nearest named things, which is what "what is here?" means on
 * a map — a shop, a restaurant, or failing that the street address.
 */
export async function reversePlace(at: LatLng): Promise<PlaceSuggestion | null> {
  // A stored place right under the finger beats Photon's nearest OSM object.
  try {
    const stored = await nearestStoredPlace(at);
    if (stored) return { ...stored, lat: round(at.lat), lng: round(at.lng) };
  } catch (error) {
    console.error("[places] stored reverse failed", error);
  }

  const url = new URL("https://photon.komoot.io/reverse");
  url.searchParams.set("lat", String(at.lat));
  url.searchParams.set("lon", String(at.lng));
  url.searchParams.set("limit", "1");
  url.searchParams.set("lang", "en");

  const res = await fetch(url, { headers: USER_AGENT, next: { revalidate: 60 * 60 * 24 } });
  if (!res.ok) throw new Error(`Photon reverse responded ${res.status}`);

  const body = (await res.json()) as { features?: PhotonFeature[] };
  const [feature] = body.features ?? [];
  if (!feature) return null;
  // Keep the tapped point: the named feature may be the whole building or
  // street, and the pin should stay where the finger went.
  const named = toSuggestion(feature);
  return named ? { ...named, lat: round(at.lat), lng: round(at.lng) } : null;
}

/** About 25 m: a tap on a venue's dot, not the café two doors down. */
const TAP_RADIUS = 0.00025;

async function nearestStoredPlace(at: LatLng): Promise<PlaceSuggestion | null> {
  const lngRadius = TAP_RADIUS / Math.cos((at.lat * Math.PI) / 180);
  const { rows } = await getDb().execute<StoredPlace>(sql`
    SELECT ${STORED_COLUMNS} FROM places
    WHERE lat BETWEEN ${at.lat - TAP_RADIUS} AND ${at.lat + TAP_RADIUS}
      AND lng BETWEEN ${at.lng - lngRadius} AND ${at.lng + lngRadius}
    ORDER BY ${distanceSquared(at)}
    LIMIT 1
  `);
  return rows[0] ? storedSuggestion(rows[0]) : null;
}

type OverpassElement = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

/**
 * Every place of one category inside the current map view: from our own
 * table where we've loaded the country, otherwise from OpenStreetMap.
 */
export async function nearbyPlaces(
  box: BoundingBox,
  category: NearbyCategory,
): Promise<PlaceSuggestion[]> {
  try {
    const { rows } = await getDb().execute<StoredPlace>(sql`
      SELECT ${STORED_COLUMNS} FROM places
      WHERE chip = ${category}
        AND lat BETWEEN ${box.south} AND ${box.north}
        AND lng BETWEEN ${box.west} AND ${box.east}
      ORDER BY confidence DESC
      LIMIT 60
    `);
    if (rows.length > 0) return rows.map(storedSuggestion);
  } catch (error) {
    console.error("[places] stored nearby failed", error);
  }
  return nearbyOsmPlaces(box, category);
}

/**
 * The same from the Overpass API: free, keyless, and reading the
 * OpenStreetMap data the map itself is drawn from. Overpass is
 * volunteer-run, so requests are capped to a small area, identified by
 * User-Agent, and cached for a day.
 */
async function nearbyOsmPlaces(box: BoundingBox, category: NearbyCategory): Promise<PlaceSuggestion[]> {
  const tags = NEARBY_CATEGORIES.find((c) => c.value === category)?.tags;
  if (!tags) return [];

  const bbox = [box.south, box.west, box.north, box.east].map((n) => n.toFixed(4)).join(",");
  const query = `[out:json][timeout:20];nwr${tags}(${bbox});out center 60;`;
  // GET, not POST: Overpass rejects some POST bodies with 406, and a GET is
  // cacheable by the Data Cache.
  const url = `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`;

  const res = await fetch(url, { headers: USER_AGENT, next: { revalidate: 60 * 60 * 24 } });
  if (!res.ok) throw new Error(`Overpass responded ${res.status}`);

  const body = (await res.json()) as { elements?: OverpassElement[] };
  const places: PlaceSuggestion[] = [];
  for (const element of body.elements ?? []) {
    const lat = element.lat ?? element.center?.lat;
    const lng = element.lon ?? element.center?.lon;
    const name = element.tags?.name;
    // Unnamed pubs and restaurants exist in OSM but are useless as options.
    if (name == null || lat == null || lng == null) continue;
    places.push({
      id: `${element.type}${element.id}`,
      name,
      kind: element.tags?.cuisine?.split(";")[0]?.replace(/_/g, " "),
      address: osmAddress(element.tags ?? {}),
      lat: round(lat),
      lng: round(lng),
    });
  }
  return places;
}

function osmAddress(tags: Record<string, string>): string {
  const street = [tags["addr:street"], tags["addr:housenumber"]].filter(Boolean).join(" ");
  return [street, tags["addr:city"]].filter(Boolean).join(", ");
}

/** Parses "lat,lng" (query string or Vercel's geo headers); null if it isn't one. */
export function parseLatLng(lat: string | null | undefined, lng: string | null | undefined): LatLng | null {
  const la = Number(lat);
  const ln = Number(lng);
  if (!lat || !lng || !Number.isFinite(la) || !Number.isFinite(ln)) return null;
  if (Math.abs(la) > 90 || Math.abs(ln) > 180) return null;
  return { lat: la, lng: ln };
}

/** Five decimals ≈ 1 m; plenty for a map pin, and keeps metadata tidy. */
function round(n: number): number {
  return Math.round(n * 1e5) / 1e5;
}
