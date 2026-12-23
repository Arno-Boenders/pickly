"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OptionMeta, OptionThumb, OptionTitle } from "@/components/vote/option-meta";
import { cn } from "@/lib/utils";
import type { MultiVoteValue, PollOption } from "@/lib/types";

import { useDict, useFmt } from "@/lib/i18n/client";

export function MultiVote({
  options,
  maxSelections,
  initialValue,
  onSubmit,
  isPending,
}: {
  options: PollOption[];
  maxSelections: number | null;
  initialValue?: MultiVoteValue;
  onSubmit: (value: MultiVoteValue) => Promise<boolean>;
  isPending: boolean;
}) {
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(initialValue?.selected ?? []),
  );

  const limitReached = maxSelections !== null && selected.size >= maxSelections;
  const datesOnly = options.every((o) => o.metadata.kind === "date" || o.metadata.kind === "time");
  // A saved empty ballot is a "none of these" answer.
  const savedNone = initialValue?.selected.length === 0;
  const d = useDict().vote;
  const t = useFmt();

  function toggle(optionId: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(optionId)) next.delete(optionId);
      else if (!limitReached) next.add(optionId);
      return next;
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        {maxSelections === null
          ? d.pickAny
          : maxSelections === 1
            ? d.pickOne
            : t(d.pickUpTo, { count: maxSelections })}
      </p>
      <ul className="flex flex-col gap-2">
        {options.map((option) => {
          const checked = selected.has(option.id);
          const disabled = !checked && limitReached;
          return (
            <li key={option.id}>
              <button
                type="button"
                role="checkbox"
                aria-checked={checked}
                disabled={disabled}
                onClick={() => toggle(option.id)}
                className={cn(
                  "option-row flex w-full items-center gap-3 rounded-lg border bg-surface p-3.5 text-left shadow-[var(--shadow-raised)]",
                  checked ? "border-primary bg-primary-wash" : !disabled && "hover:border-border-strong",
                  disabled && "cursor-not-allowed opacity-50",
                )}
              >
                <span
                  className={cn(
                    "flex size-5 shrink-0 items-center justify-center rounded border",
                    checked ? "border-primary bg-primary text-primary-foreground" : "border-border-strong",
                  )}
                  aria-hidden
                >
                  {checked && <Check className="size-3.5" />}
                </span>
                <OptionThumb option={option} />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <OptionTitle option={option} />
                  <OptionMeta title={option.title} metadata={option.metadata} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <Button
        size="lg"
        disabled={isPending || selected.size === 0}
        className="w-full sm:w-auto sm:self-start"
        onClick={() => onSubmit({ kind: "multi", selected: [...selected] })}
      >
        {isPending
          ? d.saving
          : selected.size === 0
            ? d.pickAtLeastOne
            : initialValue
              ? d.updateChoices
              : d.submitChoices}
      </Button>
      <div className="flex flex-col gap-1.5 border-t border-border pt-4">
        <p className="text-sm text-muted-foreground">
          {savedNone
            ? datesOnly
              ? d.savedNoneDates
              : d.savedNone
            : datesOnly
              ? d.noneDatesQuestion
              : d.noneQuestion}
        </p>
        {!savedNone && (
          <Button
            variant="outline"
            disabled={isPending}
            className="w-full sm:w-auto sm:self-start"
            onClick={() => onSubmit({ kind: "multi", selected: [] })}
          >
            {datesOnly ? d.noneDatesButton : d.noneButton}
          </Button>
        )}
      </div>
    </div>
  );
}
