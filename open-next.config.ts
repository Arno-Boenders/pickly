import { createHash } from "node:crypto";
import { defineCloudflareConfig, getCloudflareContext } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

// How long a cached fetch (Photon/Overpass place lookups) stays in KV. Next
// decides freshness from each fetch's own `revalidate`; this only makes sure
// old entries disappear instead of piling up.
const FETCH_CACHE_TTL_SECONDS = 7 * 24 * 60 * 60;

function fetchCacheKey(key: string) {
  return `fetch/${createHash("sha256").update(key).digest("hex")}`;
}

// Pickly has no ISR or revalidation, so prerendered pages are served straight
// from the static assets (read-only; writes are skipped). The only thing worth
// caching at runtime is `fetch` with `next: { revalidate }`, which goes to KV.
// Unlike the adapter's KV cache, keys don't change per deploy and expire, so
// the namespace doesn't grow forever.
export default defineCloudflareConfig({
  incrementalCache: {
    name: "pickly-incremental-cache",
    async get(key, cacheType) {
      if (cacheType !== "fetch") return staticAssetsIncrementalCache.get(key, cacheType);
      const kv = getCloudflareContext().env.NEXT_INC_CACHE_KV;
      if (!kv) return null;
      try {
        return await kv.get(fetchCacheKey(key), "json");
      } catch {
        return null;
      }
    },
    async set(key, value, cacheType) {
      if (cacheType !== "fetch") return;
      const kv = getCloudflareContext().env.NEXT_INC_CACHE_KV;
      if (!kv) return;
      try {
        await kv.put(fetchCacheKey(key), JSON.stringify({ value, lastModified: Date.now() }), {
          expirationTtl: FETCH_CACHE_TTL_SECONDS,
        });
      } catch {
        // A failed cache write only costs a refetch next time.
      }
    },
    async delete() {},
  },
});
