import "server-only";
import { cache } from "react";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { planFeatures } from "@/db/schema";
import { cloudflareEnv } from "@/lib/cloudflare";
import { DEFAULT_PRO_ONLY, GATED_FEATURE_KEYS, type GatedFeature, type ProOnly } from "@/lib/pro-features";

// The switches, cached in KV: MCP uptime bots list the tools every minute or
// so, and reading plan_features for each kept Neon awake. /stats rewrites the
// copy on every change; the day's expiry picks up edits made in SQL.
const CACHE_KEY = "plan-features";
const CACHE_TTL_SECONDS = 24 * 60 * 60;

async function readFromDb(): Promise<ProOnly> {
  const proOnly = { ...DEFAULT_PRO_ONLY };
  const rows = await getDb().select().from(planFeatures);
  for (const row of rows) {
    if ((GATED_FEATURE_KEYS as string[]).includes(row.feature)) proOnly[row.feature as GatedFeature] = row.pro_only;
  }
  return proOnly;
}

async function writeCache(proOnly: ProOnly): Promise<void> {
  await cloudflareEnv()
    ?.STATE?.put(CACHE_KEY, JSON.stringify(proOnly), { expirationTtl: CACHE_TTL_SECONDS })
    .catch((error) => console.error("[plan] caching plan_features failed", error));
}

/**
 * Which features are Pro-only right now: the stored switches over the
 * defaults. Read once per request, from KV when cached. If the database
 * can't be read, the defaults apply (creating a poll needs it anyway).
 */
export const getProOnly = cache(async (): Promise<ProOnly> => {
  try {
    const cached = await cloudflareEnv()?.STATE?.get(CACHE_KEY);
    if (cached) return { ...DEFAULT_PRO_ONLY, ...(JSON.parse(cached) as Partial<ProOnly>) };
  } catch (error) {
    console.error("[plan] reading the cached plan_features failed", error);
  }
  try {
    const proOnly = await readFromDb();
    await writeCache(proOnly);
    return proOnly;
  } catch (error) {
    console.error("[plan] reading plan_features failed", error);
    return { ...DEFAULT_PRO_ONLY };
  }
});

export async function setProOnly(feature: GatedFeature, proOnly: boolean): Promise<void> {
  await getDb()
    .insert(planFeatures)
    .values({ feature, pro_only: proOnly })
    .onConflictDoUpdate({ target: planFeatures.feature, set: { pro_only: proOnly, updated_at: sql`now()` } });
  await writeCache(await readFromDb());
}
