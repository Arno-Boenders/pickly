import { cn } from "@/lib/utils";

/** "Sam Jones" → "SJ", "Noor" → "NO": first and last word, or the first two letters of one. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters =
    words.length >= 2
      ? [Array.from(words[0])[0], Array.from(words[words.length - 1])[0]]
      : Array.from(words[0] ?? "?").slice(0, 2);
  return letters.join("").toLocaleUpperCase();
}

/** A steady hue per name, so someone keeps their colour across options and polls. */
function hueOf(name: string): number {
  let h = 0;
  for (const ch of name.toLowerCase()) h = (h * 31 + ch.codePointAt(0)!) % 360;
  return h;
}

/** A voter as a circle with their initials, and an optional corner badge
 * (their rank or score on that option). The full name is the tooltip. */
export function VoterAvatar({
  name,
  badge,
  muted = false,
  size = "md",
  className,
}: {
  name: string;
  badge?: string | number;
  /** Dimmed, e.g. "if need be" on a date. */
  muted?: boolean;
  size?: "sm" | "md";
  className?: string;
}) {
  const hue = hueOf(name);
  return (
    <span className={cn("relative inline-flex shrink-0", badge !== undefined && "mr-2.5", className)} title={name}>
      <span
        className={cn(
          "inline-flex items-center justify-center rounded-full font-semibold tracking-tight ring-2 ring-surface select-none",
          size === "sm" ? "size-6 text-[0.625rem]" : "size-8 text-xs",
          muted && "opacity-45",
        )}
        style={{ background: `oklch(0.86 0.07 ${hue})`, color: `oklch(0.32 0.09 ${hue})` }}
        aria-label={name}
        role="img"
      >
        {initials(name)}
      </span>
      {badge !== undefined && (
        <span className="absolute -right-2.5 -bottom-1 flex size-3.5 items-center justify-center rounded-full bg-foreground text-[0.5rem] leading-none font-bold text-background tabular-nums ring-2 ring-surface">
          {badge}
        </span>
      )}
    </span>
  );
}
