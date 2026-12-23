"use client";

import { useState } from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { useDict, useLocale } from "@/lib/i18n/client";
import { fmt as format } from "@/lib/i18n/format";

/**
 * One to five stars. Hovering with a mouse previews the rating: stars up to
 * the pointer fill lightly and stars past it fade, so you see what a click
 * would give before you make it.
 */
export function StarRating({
  name,
  value,
  onChange,
  className,
  starClassName,
  emptyClassName = "text-muted-foreground",
}: {
  /** What is being rated, for the button labels. */
  name: string;
  value: number;
  onChange: (value: number) => void;
  className?: string;
  starClassName?: string;
  /** Colour of a star that isn't filled. */
  emptyClassName?: string;
}) {
  const [hover, setHover] = useState(0);
  const rateLabel = useDict().vote.rate;
  const locale = useLocale();
  const fmt = (template: string, values: Record<string, string | number>) => format(template, values, locale);

  return (
    <span className={cn("flex", className)} onPointerLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = n <= value;
        const previewed = n <= hover;
        return (
          <button
            key={n}
            type="button"
            aria-label={fmt(rateLabel, { name, n })}
            aria-pressed={filled}
            // Touch has no hover; a preview there would stick after the tap.
            onPointerEnter={(e) => e.pointerType === "mouse" && setHover(n)}
            onClick={() => onChange(n)}
            className="rounded-sm p-0.5 outline-none focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Star
              className={cn(
                "transition-[color,fill,opacity,scale] duration-150 ease-out-quint",
                filled ? "fill-primary text-primary" : previewed ? "fill-primary/25 text-primary" : emptyClassName,
                hover > 0 && filled && !previewed && "opacity-40",
                n === hover && "scale-115",
                starClassName,
              )}
            />
          </button>
        );
      })}
    </span>
  );
}
