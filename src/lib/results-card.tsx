import { ImageResponse } from "next/og";
import { OG_COLORS, OgWordmark, ogFonts } from "@/lib/og";
import type { TallyResult } from "@/lib/voting/tally";
import type { PollOption } from "@/lib/types";
import type { Locale } from "@/lib/i18n/config";
import { resultsText } from "@/lib/i18n/results-text";

/**
 * The results as a picture: the question, the outcome and the standings
 * with their bars, in the Pickly look. Used for the results page's link
 * preview (a fixed 1200x630) and for the "Share image" button, which is as
 * tall as its standings need, so a short poll isn't mostly empty space.
 */
export async function resultsCard({
  title,
  tally,
  options,
  closed,
  size,
  maxRows,
  locale = "en",
}: {
  title: string;
  tally: TallyResult;
  options: Pick<PollOption, "id" | "metadata">[];
  closed: boolean;
  /** No height: grow with the content (the shared picture). */
  size: { width: number; height?: number };
  maxRows: number;
  locale?: Locale;
}): Promise<ImageResponse> {
  const r = resultsText(locale, options);
  const w = r.d.share;
  const winners = new Set(tally.ballotCount > 0 ? tally.winnerOptionIds : []);
  const leader = tally.rows.find((r) => winners.has(r.optionId));
  const votes = r.votes(tally.ballotCount);
  const outcome =
    tally.ballotCount === 0
      ? w.cardNoVotes
      : winners.size > 1
        ? r.d.tie
        : leader
          ? r.t(closed ? w.cardWon : w.cardLeading, { title: r.title(leader) })
          : votes;
  // The tall picture gets roomier spacing and a footer; the link preview
  // already shows the domain under it, and fits one row less under a title
  // that wraps.
  const tall = size.height === undefined;
  const longTitle = title.length > 40;
  const shown = !tall && longTitle ? maxRows - 1 : maxRows;
  const rows = tally.ballotCount > 0 ? tally.rows.slice(0, shown) : [];
  const hidden = tally.ballotCount > 0 ? tally.rows.length - rows.length : 0;
  // Only the tall picture has room for it; the link preview is a fixed size.
  const none = tall ? r.none(tally) : null;
  const height =
    size.height ??
    400 + (longTitle ? 60 : 0) + rows.length * 117 + (hidden > 0 ? 56 : 0) + (none ? 56 : 0) + 90;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          padding: tall ? "72px 72px" : "48px 72px",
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
            }}
          >
            {r.t(closed ? w.cardFinal : w.cardSoFar, { votes })}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            marginTop: tall ? 56 : 32,
            fontFamily: "Funnel Display",
            flexShrink: 0,
            fontSize: longTitle ? 46 : 60,
            lineHeight: 1.08,
            lineClamp: 2,
          }}
        >
          {title}
        </div>
        <div style={{ display: "flex", flexShrink: 0, marginTop: 14, fontSize: 32, color: OG_COLORS.mutedForeground }}>
          {outcome}
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: tall ? 18 : 12,
            marginTop: tall ? 48 : 28,
          }}
        >
          {rows.map((row) => {
            const leading = winners.has(row.optionId);
            return (
              <div
                key={row.optionId}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 20,
                  padding: tall ? "20px 24px" : "12px 22px",
                  borderRadius: 18,
                  background: OG_COLORS.surface,
                  border: `2px solid ${leading ? OG_COLORS.highlight : OG_COLORS.border}`,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    width: 44,
                    height: 44,
                    borderRadius: 22,
                    fontSize: 22,
                    fontWeight: 600,
                    background: leading ? OG_COLORS.highlight : OG_COLORS.background,
                    color: leading ? OG_COLORS.surface : OG_COLORS.mutedForeground,
                  }}
                >
                  {row.rank}
                </div>
                <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: 10, minWidth: 0 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 16, fontSize: 28 }}>
                    <span
                      style={{
                        fontWeight: 600,
                        overflow: "hidden",
                        whiteSpace: "nowrap",
                        textOverflow: "ellipsis",
                        maxWidth: size.width - 420,
                      }}
                    >
                      {r.title(row)}
                    </span>
                    <span style={{ fontWeight: 600, flexShrink: 0 }}>{r.stat(row)}</span>
                  </div>
                  <div style={{ display: "flex", height: 10, borderRadius: 5, background: OG_COLORS.background }}>
                    <div
                      style={{
                        display: "flex",
                        width: `${Math.max(row.share * 100, 2)}%`,
                        height: 10,
                        borderRadius: 5,
                        background: leading ? OG_COLORS.highlight : OG_COLORS.primary,
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
          {hidden > 0 && (
            <div style={{ display: "flex", paddingLeft: 24, fontSize: 26, color: OG_COLORS.mutedForeground }}>
              {r.t(w.cardMore, { count: hidden })}
            </div>
          )}
          {none && (
            <div style={{ display: "flex", paddingLeft: 24, fontSize: 26, color: OG_COLORS.mutedForeground }}>
              {none}
            </div>
          )}
        </div>

        {tall && (
          <div
            style={{
              display: "flex",
              marginTop: "auto",
              fontSize: 24,
              color: OG_COLORS.mutedForeground,
            }}
          >
            Made with usepickly.com
          </div>
        )}
      </div>
    ),
    { width: size.width, height, fonts: await ogFonts() },
  );
}
