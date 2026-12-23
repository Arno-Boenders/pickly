import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * The Worker's bindings, or null outside a Worker (`next start`, scripts),
 * where callers fall back or report the feature as unavailable.
 */
export function cloudflareEnv(): CloudflareEnv | null {
  try {
    return getCloudflareContext().env;
  } catch {
    return null;
  }
}

/**
 * The visitor's rough location from Cloudflare's IP geolocation, as the
 * strings it arrives in, or nulls outside a Worker (local dev).
 */
export function visitorLatLng(): [string | null, string | null] {
  try {
    const cf = getCloudflareContext().cf as { latitude?: string; longitude?: string } | undefined;
    return [cf?.latitude ?? null, cf?.longitude ?? null];
  } catch {
    return [null, null];
  }
}
