"use client";

import { useSyncExternalStore } from "react";
import { AUTH_HINT_KEY } from "@/lib/theme-init";

/**
 * Whether the visitor is signed in, as the browser knows it. Pages like the
 * home page and the guides are prerendered, so the header can't ask the
 * server: it shows the remembered state (AUTH_INIT_SCRIPT sets
 * <html data-auth> before paint) and this store checks the real session once
 * per page load, then after signing in or out.
 */
export type ClientSession = { status: "unknown" } | { status: "in"; email: string } | { status: "out" };

const UNKNOWN: ClientSession = { status: "unknown" };
let current: ClientSession = UNKNOWN;
let checked = false;
const listeners = new Set<() => void>();

function publish(next: ClientSession) {
  current = next;
  if (next.status !== "unknown") {
    document.documentElement.dataset.auth = next.status;
    try {
      localStorage.setItem(AUTH_HINT_KEY, next.status);
    } catch {
      // Private mode: the header just can't remember between visits.
    }
  }
  for (const listener of listeners) listener();
}

/** Asks Better Auth for the current session; call after signing in or out. */
export async function refreshSession(): Promise<void> {
  try {
    const response = await fetch("/api/auth/get-session", { cache: "no-store" });
    if (!response.ok) return;
    const data = (await response.json()) as { user?: { email?: string } } | null;
    publish(data?.user ? { status: "in", email: data.user.email ?? "" } : { status: "out" });
  } catch {
    // Offline: keep showing what we had.
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!checked) {
    checked = true;
    // Start from the remembered state so the first paint after hydration
    // matches what the CSS already shows.
    if (document.documentElement.dataset.auth === "in") current = { status: "in", email: "" };
    void refreshSession();
  }
  return () => {
    listeners.delete(listener);
  };
}

export function useClientSession(): ClientSession {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => UNKNOWN,
  );
}
