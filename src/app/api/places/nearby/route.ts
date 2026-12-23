import { recordEvent } from "@/lib/analytics";
import { getClientIp } from "@/lib/identity";
import {
  MAX_NEARBY_SPAN,
  NEARBY_CATEGORIES,
  type NearbyCategory,
  nearbyPlaces,
} from "@/lib/places";
import { checkNearbySearchRateLimit } from "@/lib/ratelimit";

/**
 * Every restaurant / bar / café / attraction in the current map view, for
 * the map picker's category chips. `?bbox=south,west,north,east`.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const category = searchParams.get("category") as NearbyCategory | null;
  if (!category || !NEARBY_CATEGORIES.some((c) => c.value === category)) {
    return Response.json({ places: [], error: "Unknown category" }, { status: 400 });
  }

  const [south, west, north, east] = (searchParams.get("bbox") ?? "").split(",").map(Number);
  const box = { south, west, north, east };
  if (Object.values(box).some((n) => !Number.isFinite(n)) || north <= south || east <= west) {
    return Response.json({ places: [], error: "Bad map area" }, { status: 400 });
  }
  if (north - south > MAX_NEARBY_SPAN || east - west > MAX_NEARBY_SPAN) {
    return Response.json({ places: [], error: "zoom-in" }, { status: 422 });
  }

  const { success } = await checkNearbySearchRateLimit(await getClientIp());
  if (!success) {
    return Response.json({ places: [], error: "Too many searches; give it a moment." }, { status: 429 });
  }

  try {
    const places = await nearbyPlaces(box, category);
    // The chip and how many came back, never the map area.
    await recordEvent("place_nearby", { path: "/api/places/nearby", props: { category, results: places.length } });
    return Response.json({ places });
  } catch (error) {
    console.error("[places] nearby failed", error);
    return Response.json(
      { places: [], error: "The map search service is busy; try again in a moment." },
      { status: 502 },
    );
  }
}
