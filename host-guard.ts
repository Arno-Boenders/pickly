// Every uploaded version of the Worker also answers on its own workers.dev
// address, named after the first 8 characters of the version id
// (a14dd088-pickly.<your-subdomain>.workers.dev). For production versions that
// is the live app and database outside your own domain, where its WAF rules
// don't apply, so those addresses are sent to NEXT_PUBLIC_SITE_URL. Branch
// previews (<branch>-pickly…) are left alone: they run on their own data.
//
// Off unless both WORKERS_DEV_SUBDOMAIN (your account's workers.dev
// subdomain) and NEXT_PUBLIC_SITE_URL are set.
export function versionHostRedirect(request: Request): Response | null {
  const subdomain = process.env.WORKERS_DEV_SUBDOMAIN;
  const origin = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  if (!subdomain || !origin) return null;
  const escaped = subdomain.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const versionHost = new RegExp(`^[0-9a-f]{8}-pickly\\.${escaped}\\.workers\\.dev$`);
  const url = new URL(request.url);
  if (!versionHost.test(url.hostname)) return null;
  return Response.redirect(`${origin}${url.pathname}${url.search}`, 308);
}
