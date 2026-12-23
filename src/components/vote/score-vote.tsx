"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { StarRating } from "@/components/ui/star-rating";
import { OptionMeta, OptionThumb, OptionTitle } from "@/components/vote/option-meta";
import type { PollOption, ScoreVoteValue } from "@/lib/types";

import { useDict } from "@/lib/i18n/client";

export function ScoreVote({
  options,
  initialValue,
  onSubmit,
  isPending,
}: {
  options: PollOption[];
  initialValue?: ScoreVoteValue;
  onSubmit: (value: ScoreVoteValue) => Promise<boolean>;
  isPending: boolean;
}) {
  const [scores, setScores] = useState<Record<string, number>>(initialValue?.scores ?? {});

  const allScored = options.every((o) => scores[o.id] !== undefined);
  const d = useDict().vote;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">{d.scoreHint}</p>
      <ul className="flex flex-col gap-3">
        {options.map((option) => (
          <li key={option.id} className="option-row flex items-center justify-between gap-3 rounded-lg border bg-surface p-3.5 shadow-[var(--shadow-raised)]">
            <div className="flex min-w-0 items-center gap-3">
              <OptionThumb option={option} />
              <div className="flex min-w-0 flex-col gap-1">
                <OptionTitle option={option} />
                <OptionMeta title={option.title} metadata={option.metadata} />
              </div>
            </div>
            <StarRating
              name={option.title}
              value={scores[option.id] ?? 0}
              onChange={(value) => setScores((prev) => ({ ...prev, [option.id]: value }))}
              className="items-center gap-1"
              starClassName="size-6"
            />
          </li>
        ))}
      </ul>
      <Button
        size="lg"
        disabled={isPending || !allScored}
        className="w-full sm:w-auto sm:self-start"
        onClick={() => onSubmit({ kind: "score", scores })}
      >
        {isPending
          ? d.saving
          : !allScored
            ? d.rateEvery
            : initialValue
              ? d.updateRatings
              : d.submitRatings}
      </Button>
    </div>
  );
}
