"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, LockKeyhole } from "lucide-react";
import { unlockPoll } from "@/app/actions/poll-password";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useDict, useTranslateError } from "@/lib/i18n/client";

/** Stands in for a password-protected poll until the password is typed. */
export function PollPasswordGate({ pollId }: { pollId: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const d = useDict().vote;
  const translateError = useTranslateError();

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await unlockPoll({ pollId, password });
      if (result.ok) router.refresh();
      else setError(translateError(result.error));
    });
  }

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pt-12 pb-16 sm:pt-20">
      <div className="rounded-2xl border border-border bg-surface p-6 shadow-[var(--shadow-raised)] sm:p-8">
        <span className="flex size-10 items-center justify-center rounded-full bg-primary-wash">
          <LockKeyhole className="size-5 text-primary" aria-hidden />
        </span>
        <h1 className="mt-4 text-2xl leading-tight font-bold tracking-[-0.02em]">{d.passwordTitle}</h1>
        <p className="mt-2 text-muted-foreground">{d.passwordBody}</p>
        <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-3">
          <Label htmlFor="poll-password">{d.password}</Label>
          <Input
            id="poll-password"
            type="password"
            autoComplete="off"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            maxLength={100}
            required
            autoFocus
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "poll-password-error" : undefined}
          />
          {error && (
            <p id="poll-password-error" role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" disabled={isPending} className="mt-1">
            {isPending && <Loader2 className="size-4 animate-spin" />}
            {d.openPoll}
          </Button>
        </form>
      </div>
    </main>
  );
}
