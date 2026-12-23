"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { MotionConfig, motion } from "framer-motion";
import {
  CalendarPlus,
  ChevronDown,
  ClipboardList,
  Crown,
  ImageIcon,
  Link as LinkIcon,
  MapPin,
  MessageCircle,
} from "lucide-react";
import { toast } from "sonner";
import { pollUrl } from "@/lib/site-url";
import { copyText } from "@/lib/clipboard";
import { useCopied } from "@/lib/use-copied";
import { CopiedLabel } from "@/components/copied-label";
import { noneOfTheseLine, resultsSummary } from "@/lib/results-summary";
import { whatsAppUrl } from "@/lib/whatsapp";
import { googleCalendarUrl, winningDateEvent } from "@/lib/calendar";
import { Button } from "@/components/ui/button";
import { OptionThumb, OptionTitle } from "@/components/vote/option-meta";
import { LocalDateTime } from "@/components/local-date-time";
import { TieBreaker } from "@/components/results/tie-breaker";
import { PollMap } from "@/components/poll-map";
import { mapsUrl, optionKind, optionLabel, placePins } from "@/lib/options";
import { tallyVotes } from "@/lib/voting/tally";
import { whoVoted } from "@/lib/voting/who-voted";
import { WhoVotedPanel, WhoVotedRow } from "@/components/results/who-voted";
import type { Ballot, PollOption, PollType, PollVoterName } from "@/lib/types";
import type { LiveBallots } from "@/lib/realtime";
import { useDict, useFmt, useLocale } from "@/lib/i18n/client";
import { formatStat } from "@/lib/i18n/stats";

// Only in the browser, and only loaded when Realtime is on.
const RealtimeBallots = dynamic(() => import("@/components/results/realtime-ballots"), { ssr: false });

/** Seconds between bars as the standings fill in. */
const ROW_STAGGER = 0.05;

const LIVE_INTERVAL_MS = 5000;

const noop = () => () => {};

/** Phones hand a picture to the share sheet. Desktops copy it instead,
 * since pasting is how a picture gets into a chat there. */
function canShareImages(): boolean {
  try {
    if (!matchMedia("(pointer: coarse)").matches) return false;
    return navigator.canShare?.({ files: [new File([""], "results.png", { type: "image/png" })] }) ?? false;
  } catch {
    return false;
  }
}

async function fetchImage(url: string): Promise<Blob> {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(String(response.status));
  return response.blob();
}

function download(url: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = "pickly-results.png";
  link.click();
}

export function ResultsView({
  pollId,
  pollTitle,
  pollType,
  isExpired,
  opensAt,
  initialOptions,
  initialVotes,
  live,
  voters = null,
  canFreeNames = false,
}: {
  pollId: string;
  pollTitle: string;
  pollType: PollType;
  isExpired: boolean;
  /** Set when voting hasn't opened yet. */
  opensAt: string | null;
  initialOptions: PollOption[];
  initialVotes: Ballot[];
  /** Set when Neon Realtime can push the ballots; null means poll. */
  live: LiveBallots | null;
  /** On a poll that shows who voted: its names. Null keeps ballots anonymous. */
  voters?: PollVoterName[] | null;
  /** The creator, while voting is open: may free a name voted under by mistake. */
  canFreeNames?: boolean;
}) {
  const [votes, setVotes] = useState(initialVotes);
  // The standings play in once on arrival; after that, live changes move
  // straight away instead of waiting for their turn.
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setEntered(true), 1200);
    return () => clearTimeout(timer);
  }, []);
  const [isLive, setIsLive] = useState(false);
  const [realtimeFailed, setRealtimeFailed] = useState(false);
  const pushed = live !== null && !realtimeFailed && !isExpired;
  const onPushed = useCallback((ballots: Ballot[], connected: boolean) => {
    setVotes(ballots);
    setIsLive(connected);
  }, []);
  const onGiveUp = useCallback(() => setRealtimeFailed(true), []);

  // Live results by polling, unless Realtime pushes them: every few seconds
  // while the tab is visible and the poll can still change. Each response is
  // the full set of ballots, so edits and new votes both just replace the list.
  useEffect(() => {
    if (isExpired || pushed) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function refresh() {
      if (document.visibilityState === "visible") {
        try {
          const response = await fetch(`/api/polls/${pollId}/ballots`, { cache: "no-store" });
          if (!response.ok) throw new Error(String(response.status));
          const ballots = (await response.json()) as Ballot[];
          if (!stopped) {
            setVotes(ballots);
            setIsLive(true);
          }
        } catch {
          if (!stopped) setIsLive(false);
        }
      }
      if (!stopped) timer = setTimeout(refresh, LIVE_INTERVAL_MS);
    }

    // Right away, so "Live" shows as soon as the first fetch lands.
    void refresh();
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        clearTimeout(timer);
        void refresh();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [pollId, isExpired, pushed]);

  const named = useMemo(
    () => (voters ? whoVoted(votes, voters, initialOptions.map((o) => o.id)) : null),
    [votes, voters, initialOptions],
  );
  const tally = useMemo(
    () => tallyVotes(pollType, initialOptions, votes),
    [pollType, initialOptions, votes],
  );
  // On results the standings are the point, so a pin carries the same number
  // as its bar — the winner is 1 — rather than its position in the poll.
  const ranks = useMemo(
    () => new Map(tally.rows.map((row) => [row.optionId, row.rank])),
    [tally],
  );
  const pins = useMemo(() => placePins(initialOptions, ranks), [initialOptions, ranks]);
  // Usually one id; a tie crowns every option level at the top.
  const winners = useMemo(
    () => new Set(tally.ballotCount > 0 ? tally.winnerOptionIds : []),
    [tally],
  );
  const optionsById = useMemo(
    () => new Map(initialOptions.map((o) => [o.id, o])),
    [initialOptions],
  );

  const [copied, flashCopied] = useCopied();
  const dict = useDict();
  const d = dict.results;
  const t = useFmt();
  const locale = useLocale();
  /** An option's name in the page's language (date options are stored in English). */
  const label = (optionId: string, fallback: string) => {
    const option = optionsById.get(optionId);
    return option ? optionLabel(option, locale) : fallback;
  };

  async function copyLink() {
    if (await copyText(pollUrl(pollId))) flashCopied("link");
    else toast.error(dict.vote.copyFailed);
  }

  const summary = () =>
    resultsSummary({
      title: pollTitle,
      tally,
      options: initialOptions,
      closed: isExpired,
      url: `${pollUrl(pollId)}/results`,
      locale,
    });

  async function copyResults() {
    if (await copyText(summary())) flashCopied("results");
    else toast.error(dict.vote.copyFailed);
  }

  // The share sheet only opens straight from a tap, so where it's used the
  // picture is fetched ahead, again whenever the standings change.
  const imageUrl = `/p/${pollId}/results/image`;
  const shareSheet = useSyncExternalStore(noop, canShareImages, () => false);
  const standings = tally.ballotCount > 0 ? JSON.stringify(tally.rows.map((r) => [r.optionId, r.stat])) : null;
  const [image, setImage] = useState<{ standings: string; file: File } | null>(null);
  useEffect(() => {
    if (!shareSheet || !standings) return;
    let stale = false;
    fetchImage(imageUrl)
      .then((blob) => {
        if (!stale) setImage({ standings, file: new File([blob], "pickly-results.png", { type: "image/png" }) });
      })
      .catch(() => {});
    return () => {
      stale = true;
    };
  }, [shareSheet, standings, imageUrl]);

  async function shareImage() {
    if (shareSheet) {
      try {
        const file =
          image?.standings === standings
            ? image.file
            : new File([await fetchImage(imageUrl)], "pickly-results.png", { type: "image/png" });
        await navigator.share({ files: [file], title: pollTitle });
      } catch (error) {
        if ((error as Error).name !== "AbortError") download(imageUrl);
      }
      return;
    }
    try {
      // Handing the clipboard a promise keeps Safari's "from a tap" rule.
      await navigator.clipboard.write([new ClipboardItem({ "image/png": fetchImage(imageUrl) })]);
      flashCopied("image");
    } catch {
      download(imageUrl);
      toast.success(d.imageDownloaded);
    }
  }

  const leaderRow = tally.rows.find((row) => winners.has(row.optionId));
  const tied = winners.size > 1;
  const noneCount = noneOfTheseLine(tally, initialOptions) ? (tally.noneCount ?? 0) : 0;
  const datesOnly = initialOptions.every((o) => o.metadata.kind === "date" || o.metadata.kind === "time");
  const none = noneCount > 0 ? t(datesOnly ? d.noneDates : d.none, { count: noneCount }) : null;
  const [leadBefore, leadAfter] = (isExpired ? d.picked : d.inLead).split("{title}");
  const [opensBefore, opensAfter] = d.opensAt.split("{time}");
  const leaderOption = leaderRow && !tied ? optionsById.get(leaderRow.optionId) : undefined;
  const leaderMaps =
    leaderOption && optionKind(leaderOption.metadata) === "place"
      ? mapsUrl(leaderOption.title, leaderOption.metadata)
      : null;
  const calendarEvent = winningDateEvent({
    pollId,
    title: pollTitle,
    resultsUrl: `${pollUrl(pollId)}/results`,
    closed: isExpired,
    tally,
    options: initialOptions,
  });

  return (
    <div className="flex flex-col gap-8">
      {pushed && (
        <RealtimeBallots
          pollId={pollId}
          live={live}
          initialVotes={initialVotes}
          onBallots={onPushed}
          onGiveUp={onGiveUp}
        />
      )}
      <div className="stagger flex flex-col gap-3">
        <h1 className="text-3xl leading-tight font-bold tracking-[-0.025em] sm:text-4xl">{pollTitle}</h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
          <span
            className={`inline-flex items-center gap-1.5 rounded-sm px-2 py-1 text-xs font-semibold ${
              isLive && !isExpired ? "bg-highlight-wash text-highlight-ink" : "bg-muted text-muted-foreground"
            }`}
          >
            <span className="relative flex size-2">
              {isLive && !isExpired && (
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-highlight opacity-60" />
              )}
              <span className={`relative inline-flex size-2 rounded-full ${isLive && !isExpired ? "bg-highlight" : "bg-border-strong"}`} />
            </span>
            {isExpired ? d.closed : isLive ? d.live : d.connecting}
          </span>
          <span className="tabular-nums">
            {t(d.votes, { count: tally.ballotCount })}
            {opensAt && (
              <>
                {opensBefore}
                <LocalDateTime iso={opensAt} />
                {opensAfter}
              </>
            )}
          </span>
        </div>
        {leaderRow && (
          <p className="text-lg text-muted-foreground">
            {tied ? d.tie : leadBefore}
            {!tied && (
              // The home headline's coral underline, drawn once the bars have filled.
              <span
                className="typed-mark font-semibold text-foreground"
                style={{ "--typed-total": "900ms" } as React.CSSProperties}
              >
                {label(leaderRow.optionId, leaderRow.title)}
              </span>
            )}
            {!tied && leadAfter}
          </p>
        )}
        {none && <p className="text-sm text-muted-foreground">{none}</p>}
        {tied && isExpired && (
          <TieBreaker
            pollId={pollId}
            tied={tally.rows
              .filter((row) => winners.has(row.optionId))
              .map((row) => ({ optionId: row.optionId, title: label(row.optionId, row.title) }))}
          />
        )}
        {leaderMaps && (
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              render={<a href={leaderMaps} data-track="Open in Maps" target="_blank" rel="noopener noreferrer" />}
            >
              <MapPin className="size-4" /> {d.openInMaps}
            </Button>
          </div>
        )}
        {/* Links that carry the site's address are filled in on the tap: on a
            preview only the browser knows the host. */}
        {calendarEvent && (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" render={<a href={`/p/${pollId}/results/calendar`} />}>
              <CalendarPlus className="size-4" /> {d.addToCalendar}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              render={
                <a
                  href="https://calendar.google.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => (e.currentTarget.href = googleCalendarUrl(calendarEvent))}
                />
              }
            >
              Google Calendar
            </Button>
          </div>
        )}
        {tally.ballotCount === 0 && !opensAt && (
          <p className="text-lg text-muted-foreground">{d.noVotes}</p>
        )}
      </div>

      {named?.top && (
        <p className="-mb-2 text-sm text-muted-foreground">
          {named.top === 1
            ? d.initialsFirst
            : pollType === "score"
              ? d.initialsStars
              : d.initialsRanks}
        </p>
      )}

      <MotionConfig reducedMotion="user">
        {/* The rows rise in with CSS, so they show from the first paint; the bars
            and crown follow once the page is interactive. */}
        <ol className="stagger flex flex-col gap-2.5" style={{ "--stagger-start": "150ms" } as React.CSSProperties}>
          {tally.rows.map((row, i) => {
            const option: Pick<PollOption, "title" | "metadata"> =
              optionsById.get(row.optionId) ?? { title: row.title, metadata: {} };
            const leading = winners.has(row.optionId);
            const hasImage = Boolean(option.metadata.imageUrl);
            const delay = entered ? 0 : Math.min(i, 8) * ROW_STAGGER;
            return (
              // layout: when live votes change the order, rows glide to their new place.
              <motion.li
                key={row.optionId}
                layout="position"
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                className={`relative overflow-hidden rounded-xl border bg-surface p-3.5 shadow-[var(--shadow-raised)] ${
                  leading ? "border-highlight/60" : "border-border"
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                      leading ? "bg-highlight text-highlight-foreground" : "bg-muted text-muted-foreground"
                    }`}
                    aria-label={t(d.position, { n: row.rank })}
                  >
                    {row.rank}
                  </span>
                  {/* With a picture the crown sits on the image; otherwise next to the title. */}
                  <OptionThumb option={option} winner={leading} />
                  <div className="flex min-w-0 flex-1 flex-col gap-2">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="flex min-w-0 items-center gap-1.5 font-medium">
                        <OptionTitle option={option} />
                        {leading && !hasImage && (
                          <motion.span
                            className="flex shrink-0"
                            initial={{ scale: 0, rotate: -30 }}
                            animate={{ scale: 1, rotate: 0 }}
                            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1], delay: delay + 0.55 }}
                          >
                            <Crown className="size-4 text-highlight-ink" aria-label={dict.vote.leading} />
                          </motion.span>
                        )}
                      </span>
                      {/* Keyed on the value, so a live change settles in visibly. */}
                      <span key={row.stat} className="pop shrink-0 font-semibold tabular-nums">
                        {formatStat(row.count, d.stats, locale)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                      <motion.div
                        className={`h-full rounded-full ${leading ? "bg-highlight" : "bg-primary"}`}
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.max(row.share * 100, tally.ballotCount ? 2 : 0)}%` }}
                        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: delay + 0.1 }}
                      />
                    </div>
                    {named && <WhoVotedRow marks={named.byOption.get(row.optionId) ?? []} />}
                  </div>
                </div>
              </motion.li>
            );
          })}
        </ol>
      </MotionConfig>

      {named && <WhoVotedPanel pollId={pollId} who={named} canFree={canFreeNames} />}

      <PollMap pins={pins} winnerOptionIds={tally.winnerOptionIds} defaultOpen />

      {pollType === "ranked" && tally.irvRounds && tally.irvRounds.length > 1 && (
        <RunoffRounds rounds={tally.irvRounds} winnerIds={winners} label={label} />
      )}

      <div className="rise flex flex-wrap gap-2" style={{ "--rise-delay": "500ms" } as React.CSSProperties}>
        {tally.ballotCount > 0 && (
          <>
            <Button onClick={shareImage} data-track="Share results image" aria-live="polite">
              <CopiedLabel copied={copied === "image"} icon={<ImageIcon className="size-4" />}>
                {shareSheet ? d.shareImage : d.copyImage}
              </CopiedLabel>
            </Button>
            <Button variant="outline" onClick={copyResults} data-track="Copy results" aria-live="polite">
              <CopiedLabel copied={copied === "results"} icon={<ClipboardList className="size-4" />}>
                {d.copyResults}
              </CopiedLabel>
            </Button>
            <Button
              variant="outline"
              render={
                <a
                  href="https://wa.me/"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => (e.currentTarget.href = whatsAppUrl(summary()))}
                />
              }
            >
              <MessageCircle className="size-4" /> WhatsApp
            </Button>
          </>
        )}
        <Button variant="outline" onClick={copyLink} data-track="Copy voting link" aria-live="polite">
          <CopiedLabel copied={copied === "link"} icon={<LinkIcon className="size-4" />}>
            {d.copyVotingLink}
          </CopiedLabel>
        </Button>
      </div>
    </div>
  );
}

type Round = { optionId: string; title: string; votes: number }[];

/** The instant-runoff rounds, drawn like the explainer on the landing page. */
function RunoffRounds({
  rounds,
  winnerIds,
  label,
}: {
  rounds: Round[];
  winnerIds: Set<string>;
  label: (optionId: string, fallback: string) => string;
}) {
  const d = useDict().results;
  const t = useFmt();
  const names = (rows: Round) => rows.map((r) => label(r.optionId, r.title)).join(` ${d.and} `);
  return (
    <details className="group rounded-xl border border-border bg-surface text-sm">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl p-4 font-medium [&::-webkit-details-marker]:hidden">
        {d.runoffTitle}
        <ChevronDown
          className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <ol className="divide-y divide-border border-t border-border">
        {rounds.map((round, i) => {
          const next = rounds[i + 1];
          const total = round.reduce((sum, r) => sum + r.votes, 0) || 1;
          const out = next ? round.filter((r) => !next.some((n) => n.optionId === r.optionId)) : [];
          const last = i === rounds.length - 1;
          return (
            <li key={i} className="p-4">
              <p className="font-semibold">{t(d.round, { n: i + 1 })}</p>
              <ul className="mt-3 flex flex-col gap-2">
                {[...round]
                  .sort((a, b) => b.votes - a.votes)
                  .map((r) => {
                    const isOut = out.some((o) => o.optionId === r.optionId);
                    const won = last && winnerIds.has(r.optionId);
                    return (
                      <li key={r.optionId} className="grid grid-cols-[minmax(0,9rem)_1fr_2rem] items-center gap-3">
                        <span className={`truncate ${isOut ? "text-muted-foreground line-through" : "font-medium"}`}>
                          {label(r.optionId, r.title)}
                        </span>
                        <span className="h-2 overflow-hidden rounded-full bg-muted">
                          <span
                            className={`block h-full rounded-full ${won ? "bg-highlight" : isOut ? "bg-border-strong" : "bg-primary"}`}
                            style={{ width: `${(r.votes / total) * 100}%` }}
                          />
                        </span>
                        <span className="text-right font-semibold tabular-nums">{r.votes}</span>
                      </li>
                    );
                  })}
              </ul>
              {out.length > 0 && (
                <p className="mt-3 text-muted-foreground">
                  {round.some((r) => !out.includes(r) && r.votes === out[0].votes)
                    ? t(d.levelOut, {
                        out: names(out),
                        count: out.length,
                        level: names(round.filter((r) => !out.includes(r) && r.votes === out[0].votes)),
                      })
                    : t(d.fewestOut, { out: names(out), count: out.length })}{" "}
                  {d.moveOn}
                </p>
              )}
              {last && (
                <p className="mt-3 text-muted-foreground">
                  {t(d.finish, {
                    names: names(round.filter((r) => winnerIds.has(r.optionId))),
                    count: winnerIds.size,
                  })}
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </details>
  );
}
