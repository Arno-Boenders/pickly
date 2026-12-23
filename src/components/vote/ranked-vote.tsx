"use client";

import { useState } from "react";
import { DragDropContext, Draggable, Droppable, type DropResult } from "@hello-pangea/dnd";
import { GripVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OptionMeta, OptionThumb, OptionTitle } from "@/components/vote/option-meta";
import { cn } from "@/lib/utils";
import type { PollOption, RankedVoteValue } from "@/lib/types";

/** Puts the options in a saved ranking's order. Options the ranking doesn't
 * know about (e.g. a suggestion approved while the page is open) are appended
 * in their original position, and ids no longer in the poll are dropped. */
function applyOrder(options: PollOption[], saved?: string[]): PollOption[] {
  if (!saved) return options;
  const byId = new Map(options.map((o) => [o.id, o]));
  const ranked = saved.flatMap((id) => byId.get(id) ?? []);
  const seen = new Set(saved);
  return [...ranked, ...options.filter((o) => !seen.has(o.id))];
}

import { useDict } from "@/lib/i18n/client";

export function RankedVote({
  options,
  initialValue,
  onSubmit,
  isPending,
}: {
  options: PollOption[];
  initialValue?: RankedVoteValue;
  onSubmit: (value: RankedVoteValue) => Promise<boolean>;
  isPending: boolean;
}) {
  // Only ids live in state, so options added or removed by a refresh show up
  // without losing the voter's ordering so far.
  const [rankedIds, setRankedIds] = useState(initialValue?.order);
  const order = applyOrder(options, rankedIds);
  const d = useDict().vote;

  function handleDragEnd(result: DropResult) {
    if (!result.destination) return;
    const next = order.map((o) => o.id);
    const [moved] = next.splice(result.source.index, 1);
    next.splice(result.destination.index, 0, moved);
    setRankedIds(next);
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">{d.rankedHint}</p>
      <DragDropContext onDragEnd={handleDragEnd}>
        <Droppable droppableId="ranked-options">
          {(provided) => (
            <ul ref={provided.innerRef} {...provided.droppableProps} className="flex flex-col gap-2">
              {order.map((option, index) => (
                <Draggable key={option.id} draggableId={option.id} index={index}>
                  {(dragProvided, snapshot) => (
                    <li
                      ref={dragProvided.innerRef}
                      {...dragProvided.draggableProps}
                      {...dragProvided.dragHandleProps}
                      className={cn(
                        "group/row option-row draggable flex items-center gap-3 rounded-lg border bg-surface p-3.5 shadow-[var(--shadow-raised)]",
                        snapshot.isDragging && "border-primary shadow-[var(--shadow-float)]",
                      )}
                    >
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-wash text-sm font-semibold text-primary-strong tabular-nums dark:text-primary">
                        {index + 1}
                      </span>
                      <GripVertical className="size-4 shrink-0 text-muted-foreground transition-colors group-hover/row:text-foreground" aria-hidden />
                      <OptionThumb option={option} />
                      <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <OptionTitle option={option} />
                        <OptionMeta title={option.title} metadata={option.metadata} />
                      </div>
                    </li>
                  )}
                </Draggable>
              ))}
              {provided.placeholder}
            </ul>
          )}
        </Droppable>
      </DragDropContext>
      <Button
        size="lg"
        disabled={isPending}
        className="w-full sm:w-auto sm:self-start"
        onClick={() => onSubmit({ kind: "ranked", order: order.map((o) => o.id) })}
      >
        {isPending ? d.saving : initialValue ? d.updateRanking : d.submitRanking}
      </Button>
    </div>
  );
}
