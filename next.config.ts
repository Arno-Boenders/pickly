import type { NextConfig } from "next";
import { localeRouting } from "./src/lib/i18n/config";

// Workers Builds builds every branch: `main` is deployed to production, any
// other branch becomes a Worker Preview (the `previews` block in
// wrangler.jsonc) on its own workers.dev URL. The build variables are shared,
// so a preview drops the production site URL and uses whatever host it's on.
const branch = process.env.WORKERS_CI_BRANCH;
const isPreviewBuild = Boolean(branch) && branch !== "main";

const nextConfig: NextConfig = {
  env: isPreviewBuild ? { NEXT_PUBLIC_SITE_URL: "", NEXT_PUBLIC_PREVIEW: "1" } : {},
  // `next dev` only serves its scripts to localhost. Opening it on the
  // network address (to try it on a phone) otherwise loads a page that never
  // hydrates: "Create poll" then just reloads an empty form. Set
  // DEV_LAN_HOST in .env.local to that address (comma-separated for more).
  // Exact hosts only: a `*` matches any label, so "192.168.*.*" would also
  // let 192.168.attacker.com read the dev server.
  allowedDevOrigins: process.env.DEV_LAN_HOST?.split(",").map((host) => host.trim()).filter(Boolean) ?? [],
  // pg reaches Postgres on Workers through pg-cloudflare, exported only under
  // the "workerd" condition. Node's file tracing follows the default export
  // (an empty stub), so the real files have to be included by hand.
  outputFileTracingIncludes: {
    "/**": ["./node_modules/pg-cloudflare/dist/**", "./node_modules/pg-cloudflare/esm/**"],
  },
  // The pages that act on an emailed link do so as they load, so no other
  // site may show them in a frame.
  // Languages: see src/lib/i18n/config.ts.
  async redirects() {
    return localeRouting().redirects;
  },
  async rewrites() {
    return { beforeFiles: localeRouting().rewrites, afterFiles: [], fallback: [] };
  },
  async headers() {
    const noFraming = [
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
    ];
    return [
      { source: "/results-email", headers: noFraming },
      { source: "/forget-email", headers: noFraming },
    ];
  },
};

export default nextConfig;
