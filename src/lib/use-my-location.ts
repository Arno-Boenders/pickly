"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { LatLng } from "@/lib/places-shared";

export type LocationState = "unsupported" | "idle" | "locating" | "ready" | "denied";

const noop = () => () => {};

/**
 * The browser's location, asked for only when `request()` is called — a
 * permission prompt on page load would be rude for the many polls that
 * aren't about places at all. Once the user has granted it before, the
 * position is read on mount without a new prompt.
 */
export function useMyLocation(): {
  location: LatLng | null;
  state: LocationState;
  request: () => void;
} {
  // Server render and first paint agree on "not supported"; the real answer
  // arrives on hydration, so the button never causes a mismatch.
  const supported = useSyncExternalStore(
    noop,
    () => typeof navigator !== "undefined" && "geolocation" in navigator,
    () => false,
  );
  const [location, setLocation] = useState<LatLng | null>(null);
  const [state, setState] = useState<Exclude<LocationState, "unsupported">>("idle");

  const read = useCallback((onError: (denied: boolean) => void) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocation({ lat: coords.latitude, lng: coords.longitude });
        setState("ready");
      },
      (error) => onError(error.code === error.PERMISSION_DENIED),
      { maximumAge: 5 * 60 * 1000, timeout: 10_000 },
    );
  }, []);

  useEffect(() => {
    if (!supported) return;
    let cancelled = false;
    // Already granted in an earlier visit: use it silently, no prompt.
    navigator.permissions
      ?.query({ name: "geolocation" })
      .then((status) => {
        if (cancelled || status.state !== "granted") return;
        setState("locating");
        read(() => setState("idle"));
      })
      .catch(() => {
        // Permissions API missing (older Safari): wait for an explicit request.
      });
    return () => {
      cancelled = true;
    };
  }, [read, supported]);

  const request = useCallback(() => {
    if (!supported || state === "locating") return;
    setState("locating");
    read((denied) => setState(denied ? "denied" : "idle"));
  }, [read, state, supported]);

  return { location, state: supported ? state : "unsupported", request };
}
