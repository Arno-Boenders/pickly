export const THEME_STORAGE_KEY = "pickly-theme";

/** Runs in <head> before paint so a pinned theme never flashes the other one.
 * Kept out of the "use client" theme module so the server layout gets the string. */
/** The page backgrounds (--background), for the phone's browser bar. Keep in
 * sync with globals.css. */
export const THEME_COLORS = { light: "#f2f8f8", dark: "#091517" } as const;

/** Points both theme-color tags at a pinned theme, or back at their own
 * media query for "system". Shared by the init script and setTheme. */
export const SYNC_THEME_COLOR = `function(t){document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){var own=(m.getAttribute("media")||"").indexOf("dark")>-1?"${THEME_COLORS.dark}":"${THEME_COLORS.light}";m.setAttribute("content",t==="light"?"${THEME_COLORS.light}":t==="dark"?"${THEME_COLORS.dark}":own)})}`;

export const THEME_INIT_SCRIPT = `try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t==="light"||t==="dark"){document.documentElement.dataset.theme=t;document.addEventListener("DOMContentLoaded",function(){(${SYNC_THEME_COLOR})(t)})}}catch(e){}`;

/** Remembers whether the visitor was signed in; see src/lib/session-client.ts. */
export const AUTH_HINT_KEY = "pickly-signed-in";

/** Same idea for the header: <html data-auth="in"> before paint, so a
 * prerendered page doesn't flash "Sign in" at someone who is signed in. */
export const AUTH_INIT_SCRIPT = `try{if(localStorage.getItem("${AUTH_HINT_KEY}")==="in")document.documentElement.dataset.auth="in"}catch(e){}`;

/** <html data-js> before paint: only then do .reveal elements wait, hidden,
 * for RevealOnScroll to play them in. Without JavaScript they just show. */
export const REVEAL_INIT_SCRIPT = `document.documentElement.dataset.js="";`;
