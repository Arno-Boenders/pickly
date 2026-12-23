"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, BellRing, CheckCircle2, Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { submitVote } from "@/app/actions/votes";
import type { PollOption, PollType, VoteValue } from "@/lib/types";
import { RankedVote } from "@/components/vote/ranked-vote";
import { ScoreVote } from "@/components/vote/score-vote";
import { SwipeVote } from "@/components/vote/swipe-vote";
import { MultiVote } from "@/components/vote/multi-vote";
import { AvailabilityVote } from "@/components/vote/availability-vote";
import { DistanceFromMeButton, hasMappedPlaces } from "@/components/vote/voter-location";
import { MiniStandings } from "@/components/vote/mini-standings";
import { ShareLinkBar } from "@/components/share-link-bar";
import { useDict, useTranslateError } from "@/lib/i18n/client";
import { VoterNamePicker, type MyRequest, type PickableVoter } from "@/components/vote/voter-name-picker";

export function VoteExperience({
  pollId,
  pollTitle,
  pollType,
  maxSelections,
  allowVoterEmails,
  options,
  existingVote,
  inviteToken,
  voters = null,
  myVoterId = null,
  myRequest = null,
  isCreator = false,
  lockedVoterId = null,
}: {
  pollId: string;
  pollTitle: string;
  pollType: PollType;
  maxSelections: number | null;
  allowVoterEmails: boolean;
  options: PollOption[];
  /** This browser's current ballot, if it has voted before. */
  existingVote: VoteValue | null;
  /** From a personal invite link, so voting ticks the invite off. */
  inviteToken?: string;
  /** On a poll that shows who voted: the names to pick from. */
  voters?: PickableVoter[] | null;
  /** The name this browser voted under before (or was added as). */
  myVoterId?: string | null;
  myRequest?: MyRequest;
  /** The creator adds names in the edit form, not by asking. */
  isCreator?: boolean;
  /** From an invite link that's for one of the names. */
  lockedVoterId?: string | null;
}) {
  const [voterId, setVoterId] = useState<string | null>(myVoterId);
  // The latest ballot we know the server has. Seeds the editor and is
  // refreshed after every successful submit so "change my vote" starts from
  // what was actually saved.
  const [savedVote, setSavedVote] = useState<VoteValue | null>(existingVote);
  const [screen, setScreen] = useState<"vote" | "done">("vote");
  const [lastWasUpdate, setLastWasUpdate] = useState(false);
  const [confirmSent, setConfirmSent] = useState(false);
  // Bumped when the user goes back to editing so the vote UI remounts with
  // fresh state from `savedVote` instead of whatever it was mid-edit.
  const [editSession, setEditSession] = useState(0);
  const [reminderEmail, setReminderEmail] = useState("");
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dict = useDict();
  const d = dict.vote;
  const translateError = useTranslateError();
  const [viewBefore, viewAfter] = d.alreadyVotedBody.split("{link}");

  /** Resolves to whether the vote was saved, so the vote UIs can recover
   * (e.g. the swipe deck reopening as a list) instead of dead-ending. */
  async function handleSubmit(value: VoteValue): Promise<boolean> {
    if (voters && !voterId) {
      const message = d.pickNameFirst;
      setError(message);
      toast.error(message);
      return false;
    }
    setIsPending(true);
    setError(null);
    try {
      const result = await submitVote({ pollId, value, reminderEmail, inviteToken, voterId: voterId ?? undefined });
      if (result.ok) {
        setSavedVote(value);
        setLastWasUpdate(result.updated);
        setConfirmSent(Boolean(result.resultsEmailPending));
        setScreen("done");
        return true;
      }
      setError(translateError(result.error));
      toast.error(translateError(result.error));
      return false;
    } catch {
      const message = d.saveFailed;
      setError(message);
      toast.error(message);
      return false;
    } finally {
      setIsPending(false);
    }
  }

  function editAgain() {
    setEditSession((n) => n + 1);
    setScreen("vote");
  }

  if (screen === "done") {
    return (
      <div className="flex flex-col items-start gap-4 rounded-xl border border-border bg-surface p-6 shadow-[var(--shadow-raised)]">
        {/* Once per poll, so it can celebrate a little. */}
        <span className="pop flex size-10 items-center justify-center rounded-full bg-primary-wash text-primary-strong dark:text-primary">
          <CheckCircle2 className="size-5" aria-hidden />
        </span>
        <div>
          <h2 className="font-heading text-xl font-semibold">
            {lastWasUpdate ? d.voteUpdated : d.voteIn}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{d.doneBody}</p>
          {confirmSent && (
            <p className="mt-2 text-sm text-muted-foreground">{d.confirmSent}</p>
          )}
        </div>
        <MiniStandings pollId={pollId} pollType={pollType} options={options} />
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
          <Button render={<Link href={`/p/${pollId}/results`} />}>{d.seeResults}</Button>
          <Button variant="outline" onClick={editAgain}>
            <Pencil className="size-4" /> {d.changeMyVote}
          </Button>
        </div>
        {!isCreator && (
          <div className="flex w-full flex-col gap-2 border-t border-border pt-4">
            <p className="text-sm text-muted-foreground">{d.shareNudge}</p>
            <ShareLinkBar pollId={pollId} pollTitle={pollTitle} showResults={false} className="mb-0" />
          </div>
        )}
      </div>
    );
  }

  if (options.length < 2) {
    return (
      <p className="rounded-xl border border-dashed border-border-strong p-6 text-sm text-muted-foreground">
        {d.notEnoughOptions}
      </p>
    );
  }

  const editing = savedVote !== null;

  return (
    <div className="flex flex-col gap-4">
      {hasMappedPlaces(options) && <DistanceFromMeButton />}

      {editing && (
        <div className="flex items-start gap-2.5 rounded-lg bg-primary-wash p-3.5 text-sm">
          <Pencil className="mt-0.5 size-4 shrink-0 text-primary-strong dark:text-primary" aria-hidden />
          <div className="flex flex-col gap-0.5">
            <span className="font-medium">{d.alreadyVoted}</span>
            <span className="text-muted-foreground">
              {viewBefore}
              <Link href={`/p/${pollId}/results`} className="underline underline-offset-2">
                {d.viewResults}
              </Link>
              {viewAfter}
            </span>
          </div>
        </div>
      )}

      {voters && (
        <VoterNamePicker
          pollId={pollId}
          voters={voters}
          value={voterId}
          onChange={setVoterId}
          myRequest={myRequest}
          canAsk={savedVote === null && !isCreator}
          lockedTo={lockedVoterId}
        />
      )}

      {allowVoterEmails && (
        <div className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-3.5">
          <Label htmlFor="voter-email" className="flex items-center gap-2 text-sm font-medium">
            <BellRing className="size-4 text-muted-foreground" aria-hidden /> {d.emailMe}
          </Label>
          <Input
            id="voter-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder={dict.create.emailPlaceholder}
            value={reminderEmail}
            onChange={(e) => setReminderEmail(e.target.value)}
            maxLength={254}
            className="sm:w-80"
          />
          <p className="text-xs text-muted-foreground">{d.emailHint}</p>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg bg-destructive/10 p-3.5 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{error}</span>
        </div>
      )}

      {pollType === "ranked" ? (
        <RankedVote
          key={editSession}
          options={options}
          initialValue={savedVote?.kind === "ranked" ? savedVote : undefined}
          onSubmit={handleSubmit}
          isPending={isPending}
        />
      ) : pollType === "score" ? (
        <ScoreVote
          key={editSession}
          options={options}
          initialValue={savedVote?.kind === "score" ? savedVote : undefined}
          onSubmit={handleSubmit}
          isPending={isPending}
        />
      ) : pollType === "availability" ? (
        <AvailabilityVote
          key={editSession}
          options={options}
          initialValue={savedVote?.kind === "availability" ? savedVote : undefined}
          onSubmit={handleSubmit}
          isPending={isPending}
        />
      ) : pollType === "multi" ? (
        <MultiVote
          key={editSession}
          options={options}
          maxSelections={maxSelections}
          initialValue={savedVote?.kind === "multi" ? savedVote : undefined}
          onSubmit={handleSubmit}
          isPending={isPending}
        />
      ) : (
        <SwipeVote
          key={editSession}
          options={options}
          initialValue={savedVote?.kind === "swipe" ? savedVote : undefined}
          onSubmit={handleSubmit}
          isPending={isPending}
        />
      )}
    </div>
  );
}
