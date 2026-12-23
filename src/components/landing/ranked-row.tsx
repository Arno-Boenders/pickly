import { GripVertical } from "lucide-react";

/** The look of one row in the landing page's example ballots. */
export const ROW =
  "group/row option-row flex items-center gap-3 rounded-lg border border-border bg-surface px-3.5 py-3 text-sm font-medium shadow-[var(--shadow-raised)]";

/** What's inside a ranked row, shared by the plain list and the draggable one. */
export function RankedRowContent({ name, place }: { name: string; place: number }) {
  return (
    <>
      <span className="flex size-6 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground tabular-nums">
        {place}
      </span>
      <span className="flex-1 select-none">{name}</span>
      <GripVertical className="size-4 text-muted-foreground transition-colors group-hover/row:text-foreground" aria-hidden />
    </>
  );
}
