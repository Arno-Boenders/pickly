"use client";

import { useState, useTransition } from "react";
import { Check, UserPlus, X } from "lucide-react";
import { toast } from "sonner";
import { answerVoterRequest } from "@/app/actions/voter-requests";
import { Button } from "@/components/ui/button";
import { LocalDateTime } from "@/components/local-date-time";
import { VoterAvatar } from "@/components/voter-avatar";
// Type-only: voter-requests is server-only, so this import is erased.
import type { PendingVoterRequest } from "@/lib/voter-requests";
import { useDict, useFmt, useTranslateError } from "@/lib/i18n/client";

/** The creator's inbox for people asking to be added to the list of names. */
export function VoterRequestReview({ requests, closed }: { requests: PendingVoterRequest[]; closed: boolean }) {
  const [isPending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const d = useDict().poll;
  const t = useFmt();
  const translateError = useTranslateError();

  function answer(requestId: string, name: string, approve: boolean) {
    setBusyId(requestId);
    startTransition(async () => {
      const result = await answerVoterRequest({ requestId, approve });
      if (!result.ok) toast.error(translateError(result.error));
      else toast.success(approve ? t(d.canVoteNow, { name }) : d.requestDismissed);
      setBusyId(null);
    });
  }

  return (
    <div className="mt-4 flex flex-col gap-3 rounded-lg border border-primary/40 bg-primary-wash p-4">
      <div className="flex items-start gap-2">
        <UserPlus className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <div className="flex flex-col gap-0.5">
          <h2 className="text-sm font-medium">
            {t(d.requests, { count: requests.length })}
          </h2>
          <p className="text-xs text-muted-foreground">
            {closed
              ? d.closedDismissOnly
              : d.requestsHint}
          </p>
        </div>
      </div>
      <ul className="flex flex-col gap-2">
        {requests.map((request) => (
          <li key={request.id} className="flex flex-wrap items-center gap-2 rounded-md border bg-surface p-2">
            <VoterAvatar name={request.name} size="sm" />
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-medium">{request.name}</span>
              <span className="truncate text-xs text-muted-foreground">
                <LocalDateTime iso={request.created_at} />
              </span>
            </div>
            <div className="flex shrink-0 gap-2">
              {!closed && (
                <Button type="button" size="sm" disabled={isPending} onClick={() => answer(request.id, request.name, true)}>
                  <Check className="size-3.5" />
                  {busyId === request.id && isPending ? d.adding : d.add}
                </Button>
              )}
              <Button type="button" size="sm" variant="outline" disabled={isPending} onClick={() => answer(request.id, request.name, false)}>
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
