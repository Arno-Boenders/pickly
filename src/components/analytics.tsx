"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";

/** The query parameters worth keeping: which template, and where from. */
const KEPT_PARAMS = ["starter", "utm_source", "utm_campaign", "ref"];

// Pages that show what people typed (poll titles, options, names, invited
// addresses). Their buttons and outside links are only counted when marked
// with data-track, so none of that text is ever sent.
const USER_CONTENT = /^\/(p|my-polls)(\/|$)/;

// Forms and dialogs hold what people type (option names end up in button
// labels there), so the same goes for buttons inside them on any page.
const TYPED_CONTENT = "form, [role=dialog], [role=alertdialog]";

/** "/p/3f2a…/results" → "/p/:id/results", so one row covers every poll. */
export function normalizePath(pathname: string): string {
  return pathname.replace(/^(\/(?:nl|fr))?\/(p|i)\/[^/]+/, "$1/$2/:id");
}

function send(event: { name: "pageview" | "click" | "map_shown"; path: string; referrer?: string; props?: Record<string, string> }) {
  const body = JSON.stringify(event);
  // sendBeacon survives the page being left, which is when most clicks happen.
  if (!navigator.sendBeacon?.("/api/events", body)) {
    void fetch("/api/events", { method: "POST", body, keepalive: true }).catch(() => {});
  }
}

function clickTarget(element: Element, path: string): { target: string; kind: string } | null {
  const marked = element.closest("[data-track]");
  if (marked) return { target: marked.getAttribute("data-track")!, kind: "marked" };

  const link = element.closest("a[href]");
  if (link) {
    const url = new URL((link as HTMLAnchorElement).href, location.href);
    if (url.origin !== location.origin) {
      // On a poll, an outside link is one the creator typed in.
      if (USER_CONTENT.test(path)) return null;
      return { target: url.hostname.replace(/^www\./, ""), kind: "external" };
    }
    const starter = url.searchParams.get("starter");
    return { target: normalizePath(url.pathname) + (starter ? `?starter=${starter}` : ""), kind: "link" };
  }

  if (USER_CONTENT.test(path)) return null;
  const button = element.closest("button, [role=button], [role=tab], [role=menuitem]");
  if (!button || button.closest(TYPED_CONTENT)) return null;
  // The first line only: a card-like button would otherwise send its whole
  // description glued onto its name.
  const text = button.getAttribute("aria-label") ?? (button as HTMLElement).innerText.split("\n")[0];
  const label = text.replace(/\s+/g, " ").trim();
  return label ? { target: label.slice(0, 60), kind: "button" } : null;
}

/** One map on screen, for /stats: what a paid map provider would bill per load. */
export function countMapShown(map: "picker" | "poll") {
  send({ name: "map_shown", path: normalizePath(location.pathname), props: { map } });
}

// The last page view sent, so a re-run effect (Strict Mode in dev, a
// remount) doesn't count the same view twice.
let lastView: string | null = null;

/**
 * Counts page views and clicks for /stats. No cookies or storage: the server
 * tells visitors apart only within a day, or by account when signed in
 * (src/lib/analytics.ts).
 */
export function Analytics() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();

  useEffect(() => {
    const view = `${pathname}?${search}`;
    if (pathname.startsWith("/stats") || view === lastView) return;
    lastView = view;
    const params = new URLSearchParams(search);
    const props: Record<string, string> = {};
    for (const key of KEPT_PARAMS) {
      const value = params.get(key);
      if (value) props[key] = value.replace(/[^\w.-]/g, "").slice(0, 60);
    }
    if (params.has("template")) props.template = "own";
    send({ name: "pageview", path: normalizePath(pathname), referrer: document.referrer || undefined, props });
  }, [pathname, search]);

  useEffect(() => {
    if (pathname.startsWith("/stats")) return;
    const path = normalizePath(pathname);
    function onClick(event: MouseEvent) {
      if (!(event.target instanceof Element)) return;
      const hit = clickTarget(event.target, pathname);
      if (hit) send({ name: "click", path, props: hit });
    }
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, [pathname]);

  return null;
}
