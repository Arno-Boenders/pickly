/**
 * Features that can be held back for Pro. Each one is free or Pro-only, and
 * the admin switches it on /stats (stored in `plan_features`, read with
 * `getProOnly` in src/lib/plan-features.ts). The defaults apply until a
 * feature is switched. Pro-only features show a Pro badge in the form, are
 * refused by the server for free polls, and drop out of the MCP tools for
 * anonymous callers; the pricing page lists them from here too.
 *
 * This module is client-safe: no database access.
 */
export const GATED_FEATURES = {
  passwords: { label: "Password-protected polls", defaultProOnly: false },
  suggestions: { label: "Let voters suggest options", defaultProOnly: false },
  scheduling: { label: "Scheduled opening", defaultProOnly: false },
} as const satisfies Record<string, { label: string; defaultProOnly: boolean }>;

export type GatedFeature = keyof typeof GATED_FEATURES;

/** For each feature, whether it's Pro-only right now. */
export type ProOnly = Record<GatedFeature, boolean>;

export const GATED_FEATURE_KEYS = Object.keys(GATED_FEATURES) as GatedFeature[];

export const DEFAULT_PRO_ONLY = Object.fromEntries(
  GATED_FEATURE_KEYS.map((key) => [key, GATED_FEATURES[key].defaultProOnly]),
) as ProOnly;

/** Whether a poll (or a creator on that plan) may use the feature. */
export function canUse(feature: GatedFeature, isPro: boolean, proOnly: ProOnly): boolean {
  return !proOnly[feature] || isPro;
}
