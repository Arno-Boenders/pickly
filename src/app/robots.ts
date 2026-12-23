import type { MetadataRoute } from "next";
import { canonicalOrigin, isPreview } from "@/lib/site-url";

// Polls stay crawlable on purpose: link-preview bots (Twitterbot, Slackbot)
// honour robots.txt, and the poll pages keep themselves out of search with
// a noindex tag instead.
export default function robots(): MetadataRoute.Robots {
  // Previews hold test data on workers.dev URLs: keep them out of search.
  if (isPreview) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/auth/"] },
    sitemap: `${canonicalOrigin()}/sitemap.xml`,
  };
}
