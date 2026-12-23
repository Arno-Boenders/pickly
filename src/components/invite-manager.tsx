"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { BellRing, CircleCheck, Clock, Loader2, Send, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { VoterAvatar } from "@/components/voter-avatar";
import { LocalDateTime } from "@/components/local-date-time";
import { useDict, useFmt, useTranslateError } from "@/lib/i18n/client";
import {
  remindInvitees,
  removeInvite,
  sendInvites,
  setAutoRemind,
  setCloseWhenAllVoted,
} from "@/app/actions/invites";

type Invite = {
  id: string;
  email: string;
  /** On polls that show who voted: the name it's for. */
  name: string | null;
  sent: boolean;
  voted: boolean;
  nudgeCount: number;
  canNudge: boolean;
};


export type AutoRemind = {
  on: boolean;
  /** When it goes out; null once that time has passed and it's about to. */
  at: string | null;
  /** When it went out, if it has. */
  sentAt: string | null;
};

/**
 * The creator's side of email invites: add addresses, see who has voted,
 * and remind the rest, by hand or automatically before voting closes.
 */
export function InviteManager({
  pollId,
  maxInvites,
  invites,
  nextNudgeAt,
  opensAt,
  autoRemind,
  closeWhenAllVoted,
  creatorVoted,
  names = null,
}: {
  pollId: string;
  /** On polls that show who voted: the list, so addresses go next to names. */
  names?: { id: string; name: string }[] | null;
  maxInvites: number;
  invites: Invite[];
  /** Set while the last round of reminders is too recent for another. */
  nextNudgeAt: string | null;
  /** Set while voting hasn't opened yet. */
  opensAt: string | null;
  /** Null for polls without a closing time: nothing to remind before. */
  autoRemind: AutoRemind | null;
  closeWhenAllVoted: boolean;
  /** Whether the creator has voted (signed in), which closing also waits for. */
  creatorVoted: boolean;
}) {
  const [emails, setEmails] = useState("");
  const [byName, setByName] = useState<Record<string, string>>({});
  const invitedNames = new Set(invites.map((i) => i.name).filter(Boolean));
  const openNames = (names ?? []).filter((n) => !invitedNames.has(n.name));
  const namedPairs = Object.entries(byName)
    .filter(([, email]) => email.trim() !== "")
    .map(([voterId, email]) => ({ voterId, email: email.trim() }));
  const [isPending, startTransition] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const [autoOn, setAutoOn] = useState(autoRemind?.on ?? false);
  const [closeOn, setCloseOn] = useState(closeWhenAllVoted);

  const unsent = invites.filter((i) => !i.sent).length;
  const voted = invites.filter((i) => i.voted).length;
  const remindable = invites.filter((i) => i.canNudge).length;
  const left = maxInvites - invites.length;
  const d = useDict().owner;
  const t = useFmt();
  const translateError = useTranslateError();
  const people = (count: number) => t(d.people, { count });
  const split = (template: string) => template.split("{time}");

  function run(key: string, task: () => Promise<void>) {
    setBusy(key);
    startTransition(async () => {
      await task();
      setBusy(null);
    });
  }

  function invite(text: string) {
    run("invite", async () => {
      const result = await sendInvites(pollId, text, names ? namedPairs : []);
      if (result.error) {
        toast.error(translateError(result.error));
        return;
      }
      setEmails("");
      setByName({});
      if (result.sent) {
        toast.success(t(d.invited, { people: people(result.sent) }), {
          description: d.invitedHint,
        });
      }
      if (result.optedOut) {
        toast.info(
          t(d.optedOut, { count: result.optedOut }),
        );
      }
      if (!result.sent && !result.optedOut) toast.info(d.allInvited);
    });
  }

  function remind() {
    run("remind", async () => {
      const result = await remindInvitees(pollId);
      if (result.error) toast.error(translateError(result.error));
      else toast.success(t(d.reminded, { people: people(result.sent ?? 0) }));
    });
  }

  function toggleAuto(on: boolean) {
    setAutoOn(on);
    run("auto", async () => {
      const result = await setAutoRemind(pollId, on);
      if (result.error) {
        setAutoOn(!on);
        toast.error(translateError(result.error));
      }
    });
  }

  function toggleClose(on: boolean) {
    setCloseOn(on);
    run("close", async () => {
      const result = await setCloseWhenAllVoted(pollId, on);
      if (result.error) {
        setCloseOn(!on);
        toast.error(translateError(result.error));
      } else if (result.closed) {
        toast.success(d.closedNow);
      }
    });
  }

  function remove(inviteId: string) {
    run(inviteId, async () => {
      const result = await removeInvite(pollId, inviteId);
      if (result.error) toast.error(translateError(result.error));
    });
  }

  return (
    <div className="flex flex-col gap-8">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          invite(emails);
        }}
      >
        {names ? (
          <>
            <span className="text-sm font-medium">{d.emailAddresses}</span>
            {openNames.length === 0 ? (
              <p className="text-sm text-muted-foreground">{d.everyoneHasInvite}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {openNames.map((n) => (
                  <li key={n.id} className="grid grid-cols-[minmax(0,9rem)_1fr] items-center gap-3">
                    <Label htmlFor={`invite-${n.id}`} className="flex min-w-0 items-center gap-2 font-normal">
                      <VoterAvatar name={n.name} size="sm" />
                      <span className="truncate">{n.name}</span>
                    </Label>
                    <Input
                      id={`invite-${n.id}`}
                      type="email"
                      inputMode="email"
                      placeholder="name@example.com"
                      value={byName[n.id] ?? ""}
                      onChange={(e) => setByName((prev) => ({ ...prev, [n.id]: e.target.value }))}
                      disabled={left <= 0}
                    />
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs text-muted-foreground">
              {d.namedHint} <span className="tabular-nums">{t(d.left, { left, max: maxInvites })}</span>
            </p>
          </>
        ) : (
          <>
          <Label htmlFor="invite-emails">{d.emailAddresses}</Label>
          <Textarea
            id="invite-emails"
            value={emails}
            onChange={(e) => setEmails(e.target.value)}
            placeholder={"anna@example.com, tom@example.com"}
            rows={4}
            disabled={left <= 0}
          />
          <p className="text-xs text-muted-foreground">
            {d.listHint} <span className="tabular-nums">{t(d.left, { left, max: maxInvites })}</span>
          </p>
            </>
        )}
        <div>
          <Button type="submit" disabled={isPending || (names ? namedPairs.length === 0 : !emails.trim())}>
            {busy === "invite" ? <Loader2 className="animate-spin" aria-hidden /> : <Send />}
            {d.sendInvites}
          </Button>
        </div>
      </form>

      {autoRemind && (
        <div className="rounded-lg border border-border bg-surface p-4">
          <Label htmlFor="auto-remind" className="flex items-start justify-between gap-4">
            <span className="flex items-start gap-3">
              <Clock className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
              <span className="flex flex-col gap-1">
                <span className="font-medium">{d.autoRemind}</span>
                <span className="text-sm leading-snug font-normal text-muted-foreground">
                  {autoRemind.sentAt ? (
                    <>
                      {split(d.autoSent)[0]}
                      <LocalDateTime iso={autoRemind.sentAt} />
                      {split(d.autoSent)[1]}
                    </>
                  ) : !autoOn ? (
                    d.autoOff
                  ) : autoRemind.at ? (
                    <>
                      {split(d.autoAt)[0]}
                      <LocalDateTime iso={autoRemind.at} />
                      {split(d.autoAt)[1]}
                    </>
                  ) : (
                    d.autoSoon
                  )}
                </span>
              </span>
            </span>
            {!autoRemind.sentAt && (
              <Switch id="auto-remind" checked={autoOn} onCheckedChange={toggleAuto} disabled={isPending} />
            )}
          </Label>
        </div>
      )}

      <div className="rounded-lg border border-border bg-surface p-4">
        <Label htmlFor="close-when-all-voted" className="flex items-start justify-between gap-4">
          <span className="flex items-start gap-3">
            <CircleCheck className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
            <span className="flex flex-col gap-1">
              <span className="font-medium">{d.closeWhenAll}</span>
              <span className="text-sm leading-snug font-normal text-muted-foreground">
                {closeOn
                  ? d.closeWhenAllOn
                  : d.closeWhenAllOff}
              </span>
            </span>
          </span>
          <Switch id="close-when-all-voted" checked={closeOn} onCheckedChange={toggleClose} disabled={isPending} />
        </Label>
        {closeOn && !creatorVoted && (
          <p className="mt-3 ml-7 text-sm text-muted-foreground">
            {d.youHaventVoted}{" "}
            <Link href={`/p/${pollId}`} className="font-medium text-foreground underline underline-offset-4">
              {d.voteNow}
            </Link>
          </p>
        )}
      </div>

      {invites.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-sm font-semibold text-muted-foreground tabular-nums">
              {t(d.votedOf, { voted, total: invites.length })}
            </h2>
            <Button
              variant="outline"
              size="sm"
              onClick={remind}
              disabled={isPending || remindable === 0 || Boolean(nextNudgeAt) || Boolean(opensAt)}
            >
              {busy === "remind" ? <Loader2 className="animate-spin" aria-hidden /> : <BellRing />}
              {remindable > 0 ? t(d.remindPeople, { people: people(remindable) }) : d.remind}
            </Button>
          </div>
          <p className="-mt-1 text-xs text-muted-foreground">
            {opensAt ? (
              <>
                {split(d.remindOnceOpen)[0]}
                <LocalDateTime iso={opensAt} />
                {split(d.remindOnceOpen)[1]}
              </>
            ) : nextNudgeAt ? (
              <>
                {split(d.remindNext)[0]}
                <LocalDateTime iso={nextNudgeAt} />
                {split(d.remindNext)[1]}
              </>
            ) : (
              d.remindRule
            )}
          </p>

          {unsent > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
              <span>{t(d.unsent, { people: people(unsent) })}</span>
              <Button size="sm" variant="outline" disabled={isPending} onClick={() => invite("")}>
                {d.tryAgain}
              </Button>
            </div>
          )}

          <ul className="flex flex-col gap-2">
            {invites.map((invite) => (
              <li
                key={invite.id}
                className="flex items-center gap-2 rounded-lg border border-border bg-surface p-2.5 pl-3.5"
              >
                {invite.name && <VoterAvatar name={invite.name} size="sm" />}
                <span className="min-w-0 flex-1 truncate text-sm">
                  {invite.name && <span className="font-medium">{invite.name} · </span>}
                  {invite.email}
                </span>
                {invite.nudgeCount > 0 && !invite.voted && (
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {t(d.remindedTimes, { count: invite.nudgeCount })}
                  </span>
                )}
                {invite.voted ? (
                  <Badge>{d.voted}</Badge>
                ) : invite.sent ? (
                  <Badge variant="secondary">{d.notYet}</Badge>
                ) : (
                  <Badge variant="destructive">{d.notSent}</Badge>
                )}
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t(d.remove, { email: invite.email })}
                  disabled={isPending}
                  onClick={() => remove(invite.id)}
                >
                  {busy === invite.id ? <Loader2 className="animate-spin" aria-hidden /> : <X />}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
