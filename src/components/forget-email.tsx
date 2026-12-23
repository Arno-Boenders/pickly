"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { removeEmailFromLink, requestEmailRemoval } from "@/app/actions/forget-email";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useDict, useLocalePath, useTranslateError } from "@/lib/i18n/client";
import { rich } from "@/lib/i18n/rich";

const heading = "text-3xl leading-tight font-bold tracking-[-0.025em]";

/** Step one: ask for a removal link. */
export function ForgetEmailRequest() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const d = useDict().links;
  const placeholder = useDict().create.emailPlaceholder;
  const translateError = useTranslateError();

  if (sent) {
    return (
      <>
        <h1 className={heading}>{d.checkEmail}</h1>
        <p className="text-muted-foreground">{rich(d.forgetSent, { b: (text) => <strong className="text-foreground">{text}</strong> }, { email })}</p>
      </>
    );
  }
  return (
    <>
      <h1 className={heading}>{d.forgetTitle}</h1>
      <p className="text-muted-foreground">{d.forgetIntro}</p>
      <form
        className="flex w-full flex-col gap-2 sm:max-w-80"
        onSubmit={(event) => {
          event.preventDefault();
          setError(null);
          startTransition(async () => {
            const result = await requestEmailRemoval(email);
            if ("error" in result) setError(translateError(result.error));
            else setSent(true);
          });
        }}
      >
        <Label htmlFor="forget-email">{d.email}</Label>
        <Input
          id="forget-email"
          type="email"
          autoComplete="email"
          placeholder={placeholder}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          maxLength={254}
          required
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" disabled={pending} className="mt-2 self-start">
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />} {d.sendRemoval}
        </Button>
      </form>
    </>
  );
}

/** Step two, opened from the emailed link: removes once the page runs in a
 * browser, so the email's button is the only click. */
export function ForgetEmailConfirm({ e, t, s, email }: { e: string; t: string; s: string; email: string }) {
  const [state, setState] = useState<"working" | "done" | "failed">("working");
  const started = useRef(false);
  const d = useDict().links;
  const href = useLocalePath();

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    removeEmailFromLink({ e, t, s })
      .then((result) => setState(result.ok ? "done" : "failed"))
      .catch(() => setState("failed"));
  }, [e, t, s]);

  if (state === "done") {
    return (
      <>
        <h1 className={heading}>{d.forgetDone}</h1>
        <p className="text-muted-foreground">{rich(d.forgetRemoved, { b: (text) => <strong className="text-foreground">{text}</strong> }, { email })}</p>
        <Button render={<Link href={href("/")} />}>{d.goToPickly}</Button>
      </>
    );
  }
  if (state === "failed") {
    return (
      <>
        <h1 className={heading}>{d.failed}</h1>
        <p className="text-muted-foreground">
          {rich(d.forgetFailed, {
            link: (text) => (
              <Link href="/forget-email" className="underline underline-offset-4">
                {text}
              </Link>
            ),
          })}
        </p>
      </>
    );
  }
  return (
    <>
      <h1 className={heading}>{d.removing}</h1>
      <p className="text-muted-foreground">{rich(d.removingFor, { b: (text) => <strong className="text-foreground">{text}</strong> }, { email })}</p>
    </>
  );
}
