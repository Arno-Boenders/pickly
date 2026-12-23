"use client";

import { AlertCircle, EyeOff, Users } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { VoterAvatar } from "@/components/voter-avatar";
import { MAX_NAMED_VOTERS } from "@/lib/limits";
import { cn } from "@/lib/utils";
import { useDict, useFmt } from "@/lib/i18n/client";

/** The names typed one per line, trimmed, blanks dropped. */
export function parseVoterNames(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

const CHOICES = [
  { value: false, icon: EyeOff, label: "anonymous", description: "anonymousBody" },
  { value: true, icon: Users, label: "showVoters", description: "showVotersBody" },
] as const;

/**
 * Whether ballots are anonymous or carry names. Every poll has to choose:
 * nothing is selected until the creator does. With names on, only the
 * listed people can vote, each under their own name.
 */
export function VotersStep({
  ref,
  invalid = false,
  showVoters,
  onShowVotersChange,
  namesText,
  onNamesTextChange,
  locked,
}: {
  showVoters: boolean | null;
  onShowVotersChange: (value: boolean) => void;
  namesText: string;
  onNamesTextChange: (value: string) => void;
  /** People have voted, so the choice is fixed. */
  locked: boolean;
  ref?: React.Ref<HTMLDivElement>;
  /** Create was pressed before choosing. */
  invalid?: boolean;
}) {
  const names = parseVoterNames(namesText);
  const dict = useDict();
  const d = dict.voters;
  const t = useFmt();
  return (
    <div ref={ref} className="flex scroll-mt-24 flex-col gap-4">
      {invalid && (
        <p role="alert" className="swap-in flex items-center gap-1.5 text-sm font-medium text-destructive">
          <AlertCircle className="size-4" aria-hidden /> {d.chooseOne}
        </p>
      )}
      <div
        role="radiogroup"
        aria-label={dict.create.whoVotedWhat}
        aria-invalid={invalid || undefined}
        className={cn("grid gap-2 rounded-xl sm:grid-cols-2", invalid && "outline-2 outline-offset-4 outline-destructive")}
      >
        {CHOICES.map(({ value, icon: Icon, label, description }) => {
          const active = showVoters === value;
          return (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={locked && !active}
              onClick={() => onShowVotersChange(value)}
              className={cn(
                "flex items-center gap-3 rounded-lg border p-2.5 text-left font-semibold transition-[background-color,border-color,box-shadow] duration-200 disabled:opacity-55",
                active
                  ? "border-primary bg-primary-wash shadow-[0_0_0_1px_var(--primary)]"
                  : "border-border bg-surface hover:border-border-strong",
              )}
            >
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-md",
                  active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                )}
              >
                <Icon className="size-4" aria-hidden />
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="leading-tight">{d[label]}</span>
                <span className="text-xs leading-tight font-normal text-muted-foreground">{d[description]}</span>
              </span>
            </button>
          );
        })}
      </div>

      {showVoters && (
        <div className="expand-in flex flex-col gap-2">
          <Label htmlFor="voter-names">{d.whoCanVote}</Label>
          <Textarea
            id="voter-names"
            value={namesText}
            onChange={(e) => onNamesTextChange(e.target.value)}
            placeholder={"Sam\nNoor Haddad\nJules"}
            rows={4}
          />
          <p className="text-xs text-muted-foreground">{t(d.namesHint, { max: MAX_NAMED_VOTERS })}</p>
          {names.length > 0 && (
            <ul className="flex flex-wrap gap-1.5 pt-1" aria-label={d.names}>
              {names.map((name, i) => (
                <li key={`${name}-${i}`} className="flex items-center gap-1.5 rounded-full border border-border py-0.5 pr-2.5 pl-0.5 text-sm">
                  <VoterAvatar name={name} size="sm" />
                  {name}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
