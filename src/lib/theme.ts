"use client";

import { useSyncExternalStore } from "react";
import { THEME_COLORS, THEME_STORAGE_KEY as STORAGE_KEY } from "@/lib/theme-init";

export type ThemeChoice = "system" | "light" | "dark";

const CHANGE_EVENT = "pickly-theme-change";

function readChoice(): ThemeChoice {
  const pinned = document.documentElement.dataset.theme;
  return pinned === "light" || pinned === "dark" ? pinned : "system";
}

function systemIsDark() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function subscribe(onChange: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    media.removeEventListener("change", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

export function setTheme(choice: ThemeChoice) {
  const root = document.documentElement;
  if (choice === "system") delete root.dataset.theme;
  else root.dataset.theme = choice;
  try {
    if (choice === "system") localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, choice);
  } catch {
    // Private windows can refuse storage; the choice still holds for this visit.
  }
  syncThemeColor(choice);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** The phone's browser bar follows a pinned theme, not just the system one. */
function syncThemeColor(choice: ThemeChoice) {
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    const own = (meta.getAttribute("media") ?? "").includes("dark") ? THEME_COLORS.dark : THEME_COLORS.light;
    meta.setAttribute("content", choice === "system" ? own : THEME_COLORS[choice]);
  });
}

/** The stored choice, and what it resolves to right now. */
export function useTheme(): { choice: ThemeChoice; resolved: "light" | "dark" } {
  const choice = useSyncExternalStore(subscribe, readChoice, () => "system" as const);
  const dark = useSyncExternalStore(subscribe, systemIsDark, () => false);
  return { choice, resolved: choice === "system" ? (dark ? "dark" : "light") : choice };
}
