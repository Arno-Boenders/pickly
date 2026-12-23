"use client";

import { useEffect, useRef, useState } from "react";

/**
 * "Copied" feedback on the button that was pressed, for a moment: the
 * confirmation shows where the user is looking instead of in a toast.
 * `flash(key)` marks which button; `copied` is that key, or null.
 */
export function useCopied(ms = 1500): [string | null, (key?: string) => void] {
  const [copied, setCopied] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return [
    copied,
    (key = "copied") => {
      clearTimeout(timer.current);
      setCopied(key);
      timer.current = setTimeout(() => setCopied(null), ms);
    },
  ];
}
