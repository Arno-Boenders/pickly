import { recordEvent } from "@/lib/analytics";
import { visitorLatLng } from "@/lib/cloudflare";
import { getClientIp } from "@/lib/identity";
import { PLACE_QUERY_MAX, PLACE_QUERY_MIN, parseLatLng, searchPlaces } from "@/lib/places";
import { checkPlaceSearchRateLimit } from "@/lib/ratelimit";

/**
 * Autocomplete for the create form's place options: `?q=rijksmuseum` →
 * `{ places: [{ name, address, lat, lng }] }`. Proxies the geocoder so the
 * browser never calls a third party directly and the provider can change
 * without touching the client.
 *
 * Results are biased toward `?near=lat,lng` (a place already picked in the
 * same form) or, failing that, the caller's rough location from Cloudflare's
 * IP geolocation — no permission prompt, nothing stored.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim().toLowerCase() ?? "";
  if (q.length < PLACE_QUERY_MIN || q.length > PLACE_QUERY_MAX) {
    return Response.json({ places: [] });
  }

  const [nearLat, nearLng] = searchParams.get("near")?.split(",") ?? [];
  const near =
    parseLatLng(nearLat, nearLng) ??
    parseLatLng(...visitorLatLng()) ??
    undefined;

  const { success } = await checkPlaceSearchRateLimit(await getClientIp());
  if (!success) {
    return Response.json({ places: [], error: "Too many searches; slow down a little." }, { status: 429 });
  }

  try {
    const places = await searchPlaces(q, near);
    // How many came back, never what was typed or where.
    await recordEvent("place_search", { path: "/api/places", props: { results: places.length } });
    // Not CDN-cached: the response depends on the caller's IP location.
    return Response.json({ places }, { headers: { "Cache-Control": "private, max-age=3600" } });
  } catch (error) {
    console.error("[places] search failed", error);
    return Response.json({ places: [], error: "Place search is unavailable right now." }, { status: 502 });
  }
}
