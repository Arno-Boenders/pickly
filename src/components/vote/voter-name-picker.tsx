"use client";

import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { askToVote } from "@/app/actions/voter-requests";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { VoterAvatar } from "@/components/voter-avatar";
import { cn } from "@/lib/utils";
import { useDict, useFmt, useTranslateError } from "@/lib/i18n/client";

export type PickableVoter = { id: string; name: string; taken: boolean; invited?: boolean };
/** This browser's latest request to be added, if any. */
export type MyRequest = { name: string; status: "pending" | "approved" | "rejected" } | null;

/** "Who are you?" on a poll that shows who voted. Names someone else voted
 * under are locked; the creator can free one picked by mistake. */
export function VoterNamePicker({
  pollId,
  voters,
  value,
  onChange,
  myRequest,
  canAsk,
  lockedTo = null,
}: {
  pollId: string;
  voters: PickableVoter[];
  value: string | null;
  onChange: (voterId: string) => void;
  myRequest: MyRequest;
  /** Not for someone who voted already (they have a name) or the creator. */
  canAsk: boolean;
  /** From an invite link for one of the names: that one, and no other. */
  lockedTo?: string | null;
}) {
  const lockedName = lockedTo ? voters.find((v) => v.id === lockedTo)?.name : null;
  const d = useDict().vote;
  const t = useFmt();
  return (
    <div className="flex flex-col gap-2.5 rounded-lg border border-border bg-surface p-3.5">
      <div id="voter-name-label" className="text-sm font-medium">
        {d.whoAreYou}
      </div>
      <p className="-mt-1.5 text-xs text-muted-foreground">
        {lockedName
          ? t(d.inviteFor, { name: lockedName })
          : d.showsWho}
      </p>
      <div role="radiogroup" aria-labelledby="voter-name-label" className="flex flex-wrap gap-2">
        {voters.map((voter) => {
          const picked = voter.id === value;
          return (
            <button
              key={voter.id}
              type="button"
              role="radio"
              aria-checked={picked}
              disabled={voter.taken || Boolean(lockedTo && voter.id !== lockedTo)}
              onClick={() => onChange(voter.id)}
              className={cn(
                "flex items-center gap-2 rounded-full border py-1 pr-3 pl-1 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                picked
                  ? "border-primary bg-primary-wash font-medium"
                  : "border-border hover:border-border-strong",
              )}
            >
              <VoterAvatar name={voter.name} size="sm" />
              <span>{voter.name}</span>
              {picked && <Check className="size-3.5 text-primary-strong dark:text-primary" aria-hidden />}
              {voter.taken && <span className="text-xs text-muted-foreground">{voter.invited ? d.invited : d.voted}</span>}
            </button>
          );
        })}
      </div>
      {canAsk && !lockedTo && <AskToBeAdded pollId={pollId} myRequest={myRequest} />}
    </div>
  );
}

/** "Not on the list?": the request waits for the creator, like a suggestion. */
function AskToBeAdded({ pollId, myRequest }: { pollId: string; myRequest: MyRequest }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [isPending, startTransition] = useTransition();
  const d = useDict().vote;
  const t = useFmt();
  const translateError = useTranslateError();
  const [pendingBefore, pendingAfter] = d.askedPending.split("{name}");

  if (myRequest?.status === "pending") {
    return (
      <p className="text-xs text-muted-foreground">
        {pendingBefore}
        <span className="font-medium text-foreground">{myRequest.name}</span>
        {pendingAfter}
      </p>
    );
  }

  function ask(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await askToVote({ pollId, name });
      if (result.ok) toast.success(d.asked);
      else toast.error(translateError(result.error));
    });
  }

  return (
    <div className="flex flex-col gap-2 border-t border-border pt-2.5 text-xs text-muted-foreground">
      {myRequest?.status === "rejected" && <p>{t(d.rejected, { name: myRequest.name })}</p>}
      {open ? (
        <form onSubmit={ask} className="flex flex-wrap items-center gap-2">
          <Input
            aria-label={d.yourName}
            placeholder={d.yourName}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            className="h-8 w-48"
            autoFocus
          />
          <Button type="submit" size="sm" disabled={isPending || name.trim() === ""}>
            {isPending ? d.asking : d.askToBeAdded}
          </Button>
        </form>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="self-start underline underline-offset-2 hover:text-foreground">
          {d.notOnList}
        </button>
      )}
    </div>
  );
}
