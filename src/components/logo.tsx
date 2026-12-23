import { cn } from "cn";

/** The Pickly mark: a ranked list whose top line is the pick. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 28" className={cn("size-7", className)} aria-hidden>
      <rect width="28" height="28" rx="8" className="fill-primary" />
      <rect x="7" y="7.5" width="14" height="3.5" rx="1.75" className="fill-highlight" />
      <rect x="7" y="12.5" width="10.5" height="3.5" rx="1.75" className="fill-primary-foreground" />
      <rect x="7" y="17.5" width="7" height="3.5" rx="1.75" className="fill-primary-foreground" opacity="0.6" />
    </svg>
  );
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <LogoMark />
      <span className="font-heading text-xl font-semibold tracking-[-0.03em]">Pickly</span>
    </span>
  );
}
