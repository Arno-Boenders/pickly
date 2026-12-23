"use client";

import { useTransition } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { freeVoterName } from "@/app/actions/named-voters";
import { VoterAvatar } from "@/components/voter-avatar";
import type { MarkInfo, VoterMark, WhoVoted } from "@/lib/voting/who-voted";
import { useDict, useFmt, useTranslateError } from "@/lib/i18n/client";

/** Under an option's bar: everyone who backed it, with their rank or score. */
export function WhoVotedRow({ marks }: { marks: VoterMark[] }) {
  const d = useDict().results;
  const t = useFmt();
  const detail = (info: MarkInfo) => ("n" in info ? t(d.marks[info.kind], { n: info.n }) : d.marks[info.kind]);
  if (marks.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label={d.whoVotedFor}>
      {marks.map((m) => (
        <li key={m.voterId} title={`${m.name}: ${detail(m.info)}`}>
          <VoterAvatar name={m.name} badge={m.badge} muted={m.muted} size="sm" />
          <span className="sr-only">
            {m.name}, {detail(m.info)}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Who has voted and who hasn't yet. The creator can free a name someone
 * else voted under by mistake, which removes that vote. */
export function WhoVotedPanel({ pollId, who, canFree }: { pollId: string; who: WhoVoted; canFree: boolean }) {
  const [isPending, startTransition] = useTransition();
  const d = useDict().results;
  const t = useFmt();
  const translateError = useTranslateError();

  function free(voterId: string, name: string) {
    if (!confirm(t(d.removeConfirm, { name }))) return;
    startTransition(async () => {
      const result = await freeVoterName({ pollId, voterId });
      if (result.ok) toast.success(t(d.canVoteAgain, { name }));
      else toast.error(translateError(result.error));
    });
  }

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4 text-sm">
      <div className="flex flex-col gap-2">
        <h2 className="font-medium">
          {d.voted} <span className="text-muted-foreground tabular-nums">· {who.voted.length}</span>
        </h2>
        {who.voted.length === 0 ? (
          <p className="text-muted-foreground">{d.nobodyYet}</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {who.voted.map((v) => (
              <li key={v.id} className="flex items-center gap-1.5 rounded-full border border-border py-1 pr-2.5 pl-1">
                <VoterAvatar name={v.name} size="sm" />
                {v.name}
                {canFree && (
                  <button
                    type="button"
                    onClick={() => free(v.id, v.name)}
                    disabled={isPending}
                    className="-mr-1 rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                    aria-label={t(d.removeVote, { name: v.name })}
                    title={d.removeVoteHint}
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      {who.waiting.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="font-medium">
            {d.notVotedYet} <span className="text-muted-foreground tabular-nums">· {who.waiting.length}</span>
          </h2>
          <ul className="flex flex-wrap gap-2">
            {who.waiting.map((v) => (
              <li key={v.id} className="flex items-center gap-1.5 rounded-full border border-dashed border-border py-1 pr-2.5 pl-1 text-muted-foreground">
                <VoterAvatar name={v.name} size="sm" muted />
                {v.name}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
