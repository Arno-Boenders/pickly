import { ImageResponse } from "next/og";
import { getPoll, getPollOptions } from "@/lib/poll-data";
import { OG_COLORS, OG_SIZE, OgWordmark, ogFonts } from "@/lib/og";
import type { PollType } from "@/lib/types";
import { isLocale } from "@/lib/i18n/config";
import { DICTIONARIES } from "@/lib/i18n/dictionaries";
import { fmt } from "@/lib/i18n/format";
import { optionLabel } from "@/lib/options";

export const alt = "A Pickly poll";
export const size = OG_SIZE;
export const contentType = "image/png";

const SHOWN_OPTIONS = 4;


function titleSize(title: string): number {
  if (title.length <= 28) return 76;
  if (title.length <= 56) return 60;
  return 46;
}

/** The link preview for a poll (and its results page, which inherits it):
 * the title and the first few options, so the group chat sees what's up. */
export default async function Image({ params }: { params: Promise<{ pollId: string }> }) {
  const { pollId } = await params;
  const poll = await getPoll(pollId);
  // Group chats fetch previews without the password, so show nothing of it.
  const locked = Boolean(poll?.password_hash);
  const options = poll && !locked ? await getPollOptions(pollId) : null;

  const now = Date.now();
  // Chat apps fetch previews without cookies: the poll's own language.
  const locale = poll && isLocale(poll.locale) ? poll.locale : "en";
  const w = DICTIONARIES[locale].results.share;
  const callToAction: Record<PollType, string> = {
    ranked: w.ogRanked,
    score: w.ogScore,
    swipe: w.ogSwipe,
    multi: w.ogMulti,
    availability: w.ogAvailability,
  };
  const label = !poll
    ? "Poll not found"
    : locked
      ? "Password needed"
      : poll.expires_at && new Date(poll.expires_at).getTime() <= now
        ? w.ogResultsIn
        : poll.starts_at && new Date(poll.starts_at).getTime() > now
          ? w.ogOpensSoon
          : callToAction[poll.poll_type];
  const title = locked ? "A password-protected poll" : (poll?.title ?? "This poll doesn't exist anymore");
  const optionTitles = (options ?? []).map((option) => optionLabel(option, locale));
  const hidden = optionTitles.length - SHOWN_OPTIONS;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          padding: "64px 80px",
          background: OG_COLORS.background,
          fontFamily: "Funnel Sans",
          color: OG_COLORS.foreground,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <OgWordmark />
          <div
            style={{
              display: "flex",
              padding: "10px 22px",
              borderRadius: 999,
              fontSize: 26,
              fontWeight: 600,
              background: OG_COLORS.highlightWash,
              color: OG_COLORS.foreground,
            }}
          >
            {label}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            marginTop: 40,
            fontFamily: "Funnel Display",
            fontSize: titleSize(title),
            lineHeight: 1.05,
            // Satori's line clamp: keeps very long titles to three lines.
            lineClamp: 3,
          }}
        >
          {title}
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 14,
            marginTop: "auto",
          }}
        >
          {optionTitles.slice(0, SHOWN_OPTIONS).map((option, index) => (
            <div
              key={index}
              style={{
                display: "flex",
                maxWidth: 420,
                padding: "12px 22px",
                borderRadius: 16,
                fontSize: 26,
                fontWeight: 600,
                background: OG_COLORS.surface,
                border: `2px solid ${OG_COLORS.border}`,
                overflow: "hidden",
                whiteSpace: "nowrap",
                textOverflow: "ellipsis",
              }}
            >
              {option}
            </div>
          ))}
          {hidden > 0 && (
            <div
              style={{
                display: "flex",
                padding: "12px 8px",
                fontSize: 26,
                color: OG_COLORS.mutedForeground,
              }}
            >
              {fmt(w.cardMore, { count: hidden }, locale)}
            </div>
          )}
        </div>
      </div>
    ),
    { ...size, fonts: await ogFonts() },
  );
}
