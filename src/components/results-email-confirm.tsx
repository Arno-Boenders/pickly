"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { confirmResultsLink } from "@/app/actions/results-email";
import { Button } from "@/components/ui/button";
import { useDict, useLocalePath } from "@/lib/i18n/client";
import { rich } from "@/lib/i18n/rich";

/**
 * Confirms as soon as the page opens in a browser, so the email's button is
 * the only click. Scanners that fetch links without running the page don't
 * confirm anyone; without JavaScript, the form below the heading does it.
 */
export function ResultsEmailConfirm({ p, e, s, email }: { p: string; e: string; s: string; email: string }) {
  const [state, setState] = useState<"working" | "done" | "failed">("working");
  const [pollId, setPollId] = useState<string | null>(null);
  const started = useRef(false);
  const d = useDict().links;
  const href = useLocalePath();

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    confirmResultsLink({ p, e, s })
      .then((result) => {
        setPollId(result?.pollId ?? null);
        setState(result ? "done" : "failed");
      })
      .catch(() => setState("failed"));
  }, [p, e, s]);

  if (state === "done") {
    return (
      <>
        <h1 className="text-3xl leading-tight font-bold tracking-[-0.025em]">{d.resultsDone}</h1>
        <p className="text-muted-foreground">{rich(d.resultsDoneFor, { b: (text) => <strong className="text-foreground">{text}</strong> }, { email })}</p>
        <p className="text-sm text-muted-foreground">
          {rich(d.resultsRemember, {
            link: (text) => (
              <Link href="/forget-email" className="underline underline-offset-4">
                {text}
              </Link>
            ),
          })}
        </p>
        {pollId && <Button render={<Link href={`/p/${pollId}/results`} />}>{d.resultsSoFar}</Button>}
      </>
    );
  }
  if (state === "failed") {
    return (
      <>
        <h1 className="text-3xl leading-tight font-bold tracking-[-0.025em]">{d.failed}</h1>
        <p className="text-muted-foreground">{d.resultsFailed}</p>
        <Button render={<Link href={href("/")} />}>{d.goToPickly}</Button>
      </>
    );
  }
  return (
    <>
      <h1 className="text-3xl leading-tight font-bold tracking-[-0.025em]">{d.confirming}</h1>
      <p className="text-muted-foreground">{rich(d.confirmingFor, { b: (text) => <strong className="text-foreground">{text}</strong> }, { email })}</p>
    </>
  );
}
