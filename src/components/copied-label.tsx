"use client";

import { Check } from "lucide-react";
import { useDict } from "@/lib/i18n/client";

/** A button's label that swaps to a check and "Copied" while `copied` is on. */
export function CopiedLabel({ copied, icon, children }: { copied: boolean; icon: React.ReactNode; children: React.ReactNode }) {
  const copiedText = useDict().vote.copied;
  return (
    // Keyed, so the swap plays each time the label changes.
    <span key={String(copied)} className="swap-in inline-flex items-center gap-2">
      {copied ? <Check className="size-4 text-current" aria-hidden /> : icon}
      {copied ? copiedText : children}
    </span>
  );
}
