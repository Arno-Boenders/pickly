/**
 * A Worker Preview: any branch but `main`, built by Workers Builds (see
 * next.config.ts). It runs on its own workers.dev URL, so NEXT_PUBLIC_SITE_URL
 * is left empty there and links use the current host instead.
 */
export const isPreview = process.env.NEXT_PUBLIC_PREVIEW === "1";

/**
 * Canonical public origin for share links. Always prefer NEXT_PUBLIC_SITE_URL
 * (the stable production alias, or localhost in dev) over the current host —
 * otherwise a link copied while browsing a per-deployment Vercel URL points
 * at that protected URL, and recipients hit the Vercel login page.
 */
export function siteOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  if (configured) return configured;
  if (typeof window !== "undefined") return window.location.origin;
  return "";
}

export function pollUrl(pollId: string): string {
  return `${siteOrigin()}/p/${pollId}`;
}

/** Server-side origin for metadata, robots.txt and the sitemap: never empty,
 * so it can back `metadataBase` even when the env var isn't set. */
export function canonicalOrigin(): string {
  return process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") || "https://usepickly.com";
}
