/** Where saving a template sends someone who isn't signed in: the sign-in
 * page, with a note that templates need an account, and back afterwards. */
export function signInToSaveTemplateHref(returnTo: string): string {
  return `/login?reason=template&next=${encodeURIComponent(returnTo)}`;
}

/** A `next` value that is safe to redirect to: a path on this site only.
 * Browsers drop tabs and newlines and read "\\" as "/", so "/\t/evil.com"
 * would leave the site; those are refused, then the path is resolved the way
 * a browser would and must stay on this origin. */
export function safeReturnPath(value: unknown): string | null {
  if (typeof value !== "string" || !value.startsWith("/") || /[\s\\\u0000-\u001f\u007f]/.test(value)) return null;
  const base = "https://pickly.invalid";
  const url = new URL(value, base);
  const path = `${url.pathname}${url.search}${url.hash}`;
  // "/..//evil.com" resolves to the path "//evil.com", another site again.
  return url.origin === base && !path.startsWith("//") ? path : null;
}
