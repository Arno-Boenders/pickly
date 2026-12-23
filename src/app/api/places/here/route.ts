import { visitorLatLng } from "@/lib/cloudflare";
import { parseLatLng } from "@/lib/places";

/**
 * The caller's rough location from Cloudflare's IP geolocation, used to
 * open the map picker somewhere useful before anyone shares a real location.
 * Null off the Worker (local dev), where the picker falls back to a wide view.
 */
export async function GET() {
  const at = parseLatLng(...visitorLatLng());
  return Response.json({ at }, { headers: { "Cache-Control": "private, max-age=3600" } });
}
