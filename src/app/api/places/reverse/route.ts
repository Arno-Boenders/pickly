import { recordEvent } from "@/lib/analytics";
import { getClientIp } from "@/lib/identity";
import { parseLatLng, reversePlace } from "@/lib/places";
import { checkPlaceSearchRateLimit } from "@/lib/ratelimit";

/** What's at this point? Backs tapping an unlabelled spot in the map picker. */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const at = parseLatLng(searchParams.get("lat"), searchParams.get("lng"));
  if (!at) return Response.json({ place: null, error: "Bad coordinates" }, { status: 400 });

  const { success } = await checkPlaceSearchRateLimit(await getClientIp());
  if (!success) {
    return Response.json({ place: null, error: "Too many lookups; slow down a little." }, { status: 429 });
  }

  try {
    const place = await reversePlace(at);
    // Whether something was there, never where the tap was.
    await recordEvent("place_lookup", { path: "/api/places/reverse", props: { results: place ? 1 : 0 } });
    return Response.json({ place });
  } catch (error) {
    console.error("[places] reverse failed", error);
    return Response.json({ place: null, error: "Place lookup is unavailable right now." }, { status: 502 });
  }
}
