import type { LucideIcon } from "lucide-react";
import { ExternalLink, Navigation } from "lucide-react";

export type ExampleOption = {
  icon: LucideIcon;
  title: string;
  detail: string;
  /** "1.4 km" shows a distance chip; true shows a link marker. */
  distance?: string;
  link?: boolean;
};

/** Static option cards, styled like the real ones, for marketing pages. */
export function ExampleOptions({ options, label }: { options: ExampleOption[]; label: string }) {
  return (
    <ul className="flex flex-col gap-3" aria-label={label}>
      {options.map(({ icon: Icon, title, detail, distance, link }) => (
        <li key={title} className="rounded-xl border border-border bg-surface p-4 shadow-[var(--shadow-raised)]">
          <div className="flex items-start gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary-wash text-primary-strong dark:text-primary">
              <Icon className="size-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-medium tabular-nums">{title}</p>
              <p className="text-sm text-muted-foreground tabular-nums">{detail}</p>
            </div>
            {distance && (
              <span className="inline-flex items-center gap-1 rounded-sm bg-muted px-2 py-1 text-xs font-medium tabular-nums">
                <Navigation className="size-3" aria-hidden /> {distance}
              </span>
            )}
            {link && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                Link <ExternalLink className="size-3" aria-hidden />
              </span>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
