"use client";

import { useState } from "react";
import { AnimatePresence, motion, type PanInfo } from "framer-motion";
import { Heart, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OptionMeta, OptionThumb, OptionTitle } from "@/components/vote/option-meta";
import { cn } from "@/lib/utils";
import type { PollOption, SwipeVoteValue } from "@/lib/types";
import { useDict, useFmt } from "@/lib/i18n/client";

const SWIPE_THRESHOLD = 100;

const CARD_VARIANTS = {
  enter: { scale: 0.95, opacity: 0 },
  shown: { scale: 1, opacity: 1, x: 0, rotate: 0 },
  leave: (direction: "left" | "right" | null) => ({
    x: direction === "left" ? -300 : 300,
    rotate: direction === "left" ? -15 : 15,
    opacity: 0,
  }),
};

export function SwipeVote({
  options,
  initialValue,
  onSubmit,
  isPending,
}: {
  options: PollOption[];
  initialValue?: SwipeVoteValue;
  onSubmit: (value: SwipeVoteValue) => Promise<boolean>;
  isPending: boolean;
}) {
  const [index, setIndex] = useState(0);
  const d = useDict().vote;
  const answerLabels = useDict().votingStyles;
  const t = useFmt();
  const [likes, setLikes] = useState<Record<string, boolean>>(initialValue?.likes ?? {});
  const [lastDirection, setLastDirection] = useState<"left" | "right" | null>(null);
  // Swiping is one-way, so an existing vote opens as a reviewable list
  // instead of making people redo the whole deck.
  const [reviewing, setReviewing] = useState(Boolean(initialValue));

  const current = options[index];
  const done = index >= options.length;

  async function decide(liked: boolean) {
    if (!current) return;
    const next = { ...likes, [current.id]: liked };
    setLikes(next);
    setLastDirection(liked ? "right" : "left");
    const nextIndex = index + 1;
    setIndex(nextIndex);
    if (nextIndex >= options.length) {
      const saved = await onSubmit({ kind: "swipe", likes: next });
      // The deck is spent; fall back to the list so the answers can be
      // checked and resubmitted rather than leaving a dead "All done" card.
      if (!saved) setReviewing(true);
    }
  }

  function handleDragEnd(_: unknown, info: PanInfo) {
    if (info.offset.x > SWIPE_THRESHOLD) decide(true);
    else if (info.offset.x < -SWIPE_THRESHOLD) decide(false);
  }

  function restartDeck() {
    setIndex(0);
    setLastDirection(null);
    setReviewing(false);
  }

  if (reviewing) {
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">
          {d.reviewHint}
        </p>
        <ul className="flex flex-col gap-2">
          {options.map((option) => {
            const liked = likes[option.id];
            return (
              <li
                key={option.id}
                className="option-row flex items-center justify-between gap-3 rounded-lg border bg-surface p-3.5 shadow-[var(--shadow-raised)]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <OptionThumb option={option} />
                  <div className="flex min-w-0 flex-col gap-1">
                    <OptionTitle option={option} />
                    <OptionMeta title={option.title} metadata={option.metadata} />
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    variant="outline"
                    size="icon"
                    className={cn(
                      "rounded-full",
                      liked === false && "border-foreground bg-foreground text-background hover:bg-foreground hover:text-background",
                    )}
                    aria-pressed={liked === false}
                    aria-label={t(d.noTo, { title: option.title })}
                    onClick={() => setLikes((prev) => ({ ...prev, [option.id]: false }))}
                  >
                    <X className="size-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    className={cn(
                      "rounded-full",
                      liked === true && "border-primary bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground",
                    )}
                    aria-pressed={liked === true}
                    aria-label={t(d.yesTo, { title: option.title })}
                    onClick={() => setLikes((prev) => ({ ...prev, [option.id]: true }))}
                  >
                    <Heart className="size-4" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="lg"
            disabled={isPending}
            onClick={() => onSubmit({ kind: "swipe", likes })}
          >
            {isPending ? d.saving : initialValue ? d.saveChanges : d.submitAnswers}
          </Button>
          <Button variant="ghost" onClick={restartDeck} disabled={isPending}>
            <RotateCcw className="size-4" /> {d.swipeAgain}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-6">
      <p className="text-sm text-muted-foreground">
        {d.swipeHint}
      </p>

      <div className="relative h-72 w-full max-w-sm">
        {/* custom: a leaving card keeps the props of its last render, from
            before this decision, so its direction is handed over here. */}
        <AnimatePresence custom={lastDirection}>
          {!done && current && (
            <motion.div
              key={current.id}
              className="absolute inset-0 flex cursor-grab flex-col items-center justify-center rounded-2xl border bg-surface p-6 text-center shadow-[var(--shadow-float)] active:cursor-grabbing"
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.7}
              onDragEnd={handleDragEnd}
              custom={lastDirection}
              variants={CARD_VARIANTS}
              initial="enter"
              animate="shown"
              exit="leave"
              transition={{ duration: 0.25 }}
            >
              {current.metadata.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={current.metadata.imageUrl}
                  alt=""
                  className="mb-3 h-32 w-full rounded-lg object-cover"
                />
              )}
              <h3 className="text-lg font-semibold">
                <OptionTitle option={current} className="font-semibold" />
              </h3>
              <div className="mt-1 flex justify-center">
                <OptionMeta title={current.title} metadata={{ ...current.metadata, imageUrl: undefined }} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {done && (
          <div className="flex h-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed text-center">
            <p className="font-medium">
              {isPending ? d.savingSwipes : d.lastOne}
            </p>
          </div>
        )}
      </div>

      {!done && (
        <div className="flex items-center gap-4">
          <Button
            variant="outline"
            size="icon"
            className="size-14 rounded-full"
            onClick={() => decide(false)}
            aria-label={answerLabels.no}
          >
            <X className="size-6" />
          </Button>
          <Button
            size="icon"
            className="size-14 rounded-full"
            onClick={() => decide(true)}
            aria-label={answerLabels.yes}
          >
            <Heart className="size-6" />
          </Button>
        </div>
      )}

      {index > 0 && !done && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
        >
          <RotateCcw className="size-4" /> {d.back}
        </Button>
      )}

      <p className="text-xs text-muted-foreground">
        {Math.min(index, options.length)} / {options.length}
      </p>
    </div>
  );
}
