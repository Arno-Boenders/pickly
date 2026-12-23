"use client";

import { useEffect, useRef, useState } from "react";
import { Dices } from "lucide-react";
import { Button } from "@/components/ui/button";
import { tieBreak } from "@/lib/voting/tie-break";
import { useDict, useFmt } from "@/lib/i18n/client";

const SPIN_MS = 1400;
const STEP_MS = 90;

/** "Pick one for us" under a tie on a closed poll: flicks through the tied
 * options, then lands on the same one for everyone (see tieBreak). */
export function TieBreaker({ pollId, tied }: { pollId: string; tied: { optionId: string; title: string }[] }) {
  const [shown, setShown] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const d = useDict().results;
  const t = useFmt();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const pickId = tieBreak(
    pollId,
    tied.map((t) => t.optionId),
  );
  const titleOf = (id: string | null) => tied.find((t) => t.optionId === id)?.title ?? "";

  function pick() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(pickId);
      setDone(true);
      return;
    }
    const started = Date.now();
    let i = 0;
    const step = () => {
      if (Date.now() - started >= SPIN_MS) {
        setShown(pickId);
        setDone(true);
        return;
      }
      setShown(tied[i++ % tied.length].optionId);
      timer.current = setTimeout(step, STEP_MS);
    };
    step();
  }

  const [before, after] = (done ? d.pickedByPickly : d.picking).split("{title}");
  if (!shown) {
    return (
      <div>
        <Button size="sm" variant="outline" onClick={pick} data-track="Break the tie">
          <Dices className="size-4" /> {d.pickForUs}
        </Button>
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-highlight/60 bg-highlight-wash p-3.5 text-sm" aria-live="polite">
      <p className="text-base">
        {before}
        <span className="font-semibold text-foreground">{titleOf(shown)}</span>
        {after}
      </p>
      {done && (
        <p className="mt-1 text-muted-foreground">
          {t(d.drawn, { count: tied.length })}
        </p>
      )}
    </div>
  );
}
