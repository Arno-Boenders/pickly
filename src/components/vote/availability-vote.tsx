"use client";

import { useState } from "react";
import { Check, CheckCheck, Minus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OptionMeta, OptionThumb, OptionTitle } from "@/components/vote/option-meta";
import { cn } from "@/lib/utils";
import { useDict, useFmt } from "@/lib/i18n/client";
import type { Availability, AvailabilityVoteValue, PollOption } from "@/lib/types";

const ANSWERS: { value: Availability; label: "yes" | "ifNeedBe" | "no"; icon: typeof Check; active: string }[] = [
  { value: "yes", label: "yes", icon: Check, active: "border-primary bg-primary text-primary-foreground" },
  { value: "maybe", label: "ifNeedBe", icon: Minus, active: "border-highlight bg-highlight text-highlight-foreground" },
  { value: "no", label: "no", icon: X, active: "border-destructive/60 bg-destructive/15 text-foreground" },
];

/** Yes, if need be, or no for every option: the Doodle way of finding a
 * date that everyone can make. */
export function AvailabilityVote({
  options,
  initialValue,
  onSubmit,
  isPending,
}: {
  options: PollOption[];
  initialValue?: AvailabilityVoteValue;
  onSubmit: (value: AvailabilityVoteValue) => Promise<boolean>;
  isPending: boolean;
}) {
  const [answers, setAnswers] = useState<Record<string, Availability>>(initialValue?.answers ?? {});
  const left = options.filter((o) => answers[o.id] === undefined).length;
  const allYes = options.every((o) => answers[o.id] === "yes");
  const d = useDict().vote;
  const answerLabels = useDict().votingStyles;
  const t = useFmt();

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">{d.availabilityHint}</p>
      {/* Three taps per option add up: one tap for the easy case, and any
          option can still be changed afterwards. */}
      {options.length > 1 && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="self-start"
          disabled={allYes}
          onClick={() => setAnswers(Object.fromEntries(options.map((o) => [o.id, "yes" as const])))}
        >
          <CheckCheck /> {d.allYes}
        </Button>
      )}
      <ul className="flex flex-col gap-2.5">
        {options.map((option) => (
          <li
            key={option.id}
            className="option-row flex flex-col gap-3 rounded-lg border bg-surface p-3.5 shadow-[var(--shadow-raised)] sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex min-w-0 items-center gap-3">
              <OptionThumb option={option} />
              <div className="flex min-w-0 flex-col gap-1">
                <OptionTitle option={option} />
                <OptionMeta title={option.title} metadata={option.metadata} />
              </div>
            </div>
            <div role="radiogroup" aria-label={option.title} className="grid shrink-0 grid-cols-3 gap-1.5">
              {ANSWERS.map(({ value, label, icon: Icon, active }) => {
                const checked = answers[option.id] === value;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    onClick={() => setAnswers((prev) => ({ ...prev, [option.id]: value }))}
                    className={cn(
                      "flex items-center justify-center gap-1 rounded-md border px-2.5 py-2 text-sm font-medium whitespace-nowrap transition-colors",
                      checked ? active : "border-border text-muted-foreground hover:bg-muted/50",
                    )}
                  >
                    <Icon className="size-3.5" aria-hidden />
                    {answerLabels[label]}
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ul>
      <Button
        size="lg"
        disabled={isPending || left > 0}
        className="w-full sm:w-auto sm:self-start"
        onClick={() => onSubmit({ kind: "availability", answers })}
      >
        {isPending
          ? d.saving
          : left > 0
            ? t(d.answerEvery, { count: left })
            : initialValue
              ? d.updateAnswers
              : d.submitAnswers}
      </Button>
    </div>
  );
}
