"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Copy, Loader2, MailPlus, Pencil, RotateCcw, Save, Trash2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { pollUrl } from "@/lib/site-url";
import { copyText } from "@/lib/clipboard";
import { toLocalInput } from "@/lib/expiry";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { closePoll, deletePoll, reopenPoll } from "@/app/actions/owned-polls";
import { savePollAsTemplate } from "@/app/actions/templates";
import { useDict, useTranslateError } from "@/lib/i18n/client";

export function PollRowActions({ pollId, closed }: { pollId: string; closed: boolean }) {
  const [confirming, setConfirming] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [isPending, startTransition] = useTransition();
  const d = useDict().myPolls;
  const copyFailed = useDict().vote.copyFailed;
  const translateError = useTranslateError();

  async function copyLink() {
    if (await copyText(pollUrl(pollId))) toast.success(d.linkCopied);
    else toast.error(copyFailed);
  }

  function close() {
    startTransition(async () => {
      const { error } = await closePoll(pollId);
      if (error) toast.error(translateError(error));
      else toast.success(d.pollClosed);
    });
  }

  function reopen(closesAt: string | null) {
    startTransition(async () => {
      const { error } = await reopenPoll(pollId, closesAt);
      if (error) {
        toast.error(translateError(error));
        return;
      }
      setReopening(false);
      toast.success(d.pollReopened);
    });
  }

  function saveAsTemplate() {
    startTransition(async () => {
      const { error } = await savePollAsTemplate(pollId);
      if (error) toast.error(translateError(error));
      else toast.success(d.savedTemplate);
    });
  }

  function remove() {
    startTransition(async () => {
      const { error } = await deletePoll(pollId);
      if (error) toast.error(translateError(error));
      else toast.success(d.pollDeleted);
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" size="sm" onClick={copyLink}>
        <Copy className="size-3.5" /> {d.copyLink}
      </Button>
      <Button variant="outline" size="sm" render={<Link href={`/p/${pollId}/edit`} />}>
        <Pencil className="size-3.5" /> {d.edit}
      </Button>
      {!closed && (
        <Button variant="outline" size="sm" render={<Link href={`/p/${pollId}/invite`} />}>
          <MailPlus className="size-3.5" /> {d.inviteVoters}
        </Button>
      )}
      {closed ? (
        <ReopenDialog open={reopening} onOpenChange={setReopening} onReopen={reopen} isPending={isPending} />
      ) : (
        <Button variant="outline" size="sm" onClick={close} disabled={isPending}>
          <XCircle className="size-3.5" /> {d.closeNow}
        </Button>
      )}
      <Button variant="outline" size="sm" onClick={saveAsTemplate} disabled={isPending}>
        <Save className="size-3.5" /> {d.saveAsTemplate}
      </Button>
      {confirming ? (
        <>
          <Button variant="destructive" size="sm" onClick={remove} disabled={isPending}>
            {d.confirmDelete}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setConfirming(false)} disabled={isPending}>
            {d.cancel}
          </Button>
        </>
      ) : (
        <Button variant="ghost" size="sm" onClick={() => setConfirming(true)}>
          <Trash2 className="size-3.5" /> {d.delete}
        </Button>
      )}
    </div>
  );
}

function ReopenDialog({
  open,
  onOpenChange,
  onReopen,
  isPending,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReopen: (closesAt: string | null) => void;
  isPending: boolean;
}) {
  const [untilClosed, setUntilClosed] = useState(false);
  const d = useDict().myPolls;
  const create = useDict().create;
  // Filled in when the dialog opens, so the suggestion is a day from then.
  const [closesAtLocal, setClosesAtLocal] = useState("");

  function handleOpenChange(next: boolean) {
    if (next) {
      setUntilClosed(false);
      setClosesAtLocal(toLocalInput(new Date(Date.now() + 24 * 60 * 60 * 1000)));
    }
    onOpenChange(next);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    onReopen(untilClosed ? null : new Date(closesAtLocal).toISOString());
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button variant="outline" size="sm" disabled={isPending} />}>
        <RotateCcw className="size-3.5" /> {d.reopen}
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{d.reopenTitle}</DialogTitle>
            <DialogDescription>
              {d.reopenBody}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label id="reopen-closes-label">{create.votingCloses}</Label>
            <div
              role="radiogroup"
              aria-labelledby="reopen-closes-label"
              className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1"
            >
              {[
                { value: false, label: create.atSetTime },
                { value: true, label: create.whenIClose },
              ].map(({ value, label }) => (
                <button
                  key={label}
                  type="button"
                  role="radio"
                  aria-checked={untilClosed === value}
                  onClick={() => setUntilClosed(value)}
                  className={cn(
                    "flex h-8 items-center justify-center rounded-md px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground",
                    untilClosed === value && "bg-surface text-foreground shadow-[var(--shadow-raised)]",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            {!untilClosed && (
              <Input
                type="datetime-local"
                aria-label={create.whenVotingCloses}
                value={closesAtLocal}
                min={toLocalInput(new Date())}
                onChange={(e) => setClosesAtLocal(e.target.value)}
                required
              />
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {d.cancel}
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? <Loader2 className="animate-spin" aria-hidden /> : <RotateCcw />}
              {d.reopen}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
