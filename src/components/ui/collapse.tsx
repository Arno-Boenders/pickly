"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Opens and closes to its content's height. It clips only while moving, so
 * focus rings and dropdowns inside aren't cut off once open. Closed, the
 * content stays in the page but is inert. Spacing above the content belongs
 * in `className` (as padding), so it folds away with it.
 */
export function Collapse({
  open,
  id,
  className,
  children,
}: {
  open: boolean;
  id?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const [moving, setMoving] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    setMoving(true);
  }

  return (
    <div
      id={id}
      inert={!open}
      onTransitionEnd={(e) => e.target === e.currentTarget && setMoving(false)}
      className={cn(
        "grid transition-[grid-template-rows,opacity] duration-300 ease-out-quint",
        open ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0",
      )}
    >
      <div className={cn("min-h-0", (!open || moving) && "overflow-hidden")}>
        <div className={className}>{children}</div>
      </div>
    </div>
  );
}
