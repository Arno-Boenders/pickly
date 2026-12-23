"use client";

import { useState, useTransition } from "react";
import { Check, Inbox, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { resolveSuggestion } from "@/app/actions/suggestions";
import { LocalDateTime } from "@/components/local-date-time";
// Type-only: poll-suggestions is server-only, so this import is erased.
import type { PendingSuggestion } from "@/lib/poll-suggestions";
import { useDict, useFmt, useTranslateError } from "@/lib/i18n/client";

/**
 * The creator's inbox for what voters proposed: adding one turns it into a
 * real option at the end of the list, dismissing one drops it. Only rendered
 * for whoever can manage the poll (see `canManagePoll`).
 */
export function SuggestionReview({
  suggestions,
  closed,
}: {
  suggestions: PendingSuggestion[];
  /** Voting is over, so options can only be dismissed now. */
  closed: boolean;
}) {
  const [isPending, startTransition] = useTransition();
  // Which row was acted on, so only its buttons show the wait.
  const [busyId, setBusyId] = useState<string | null>(null);
  const d = useDict().poll;
  const t = useFmt();
  const translateError = useTranslateError();

  function resolve(suggestionId: string, approve: boolean) {
    setBusyId(suggestionId);
    startTransition(async () => {
      const result = await resolveSuggestion({ suggestionId, approve });
      if (!result.ok) toast.error(translateError(result.error));
      else toast.success(approve ? d.added : d.dismissed);
      setBusyId(null);
    });
  }

  return (
    <div className="mt-4 flex flex-col gap-3 rounded-lg border border-primary/40 bg-primary-wash p-4">
      <div className="flex items-start gap-2">
        <Inbox className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <div className="flex flex-col gap-0.5">
          <h2 className="text-sm font-medium">
            {t(d.suggestions, { count: suggestions.length })}
          </h2>
          <p className="text-xs text-muted-foreground">
            {closed
              ? d.closedDismissOnly
              : d.suggestionsHint}
          </p>
        </div>
      </div>

      <ul className="flex flex-col gap-2">
        {suggestions.map((suggestion) => (
          <li
            key={suggestion.id}
            className="flex flex-wrap items-center gap-2 rounded-md border bg-surface p-2"
          >
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium">{suggestion.title}</span>
              <span className="truncate text-xs text-muted-foreground">
                {suggestion.metadata.address ? `${suggestion.metadata.address} · ` : ""}
                <LocalDateTime iso={suggestion.created_at} />
              </span>
            </div>
            <div className="flex shrink-0 gap-2">
              {!closed && (
                <Button
                  type="button"
                  size="sm"
                  disabled={isPending}
                  onClick={() => resolve(suggestion.id, true)}
                >
                  <Check className="size-3.5" />
                  {busyId === suggestion.id && isPending ? d.adding : d.add}
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isPending}
                onClick={() => resolve(suggestion.id, false)}
              >
                <X className="size-3.5" />
                {d.dismiss}
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
