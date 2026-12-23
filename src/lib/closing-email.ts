import type { TallyResult } from "@/lib/voting/tally";
import type { PollOption } from "@/lib/types";
import { googleCalendarUrl, winningDateEvent } from "@/lib/calendar";
import { noneOfTheseLine } from "@/lib/results-summary";
import { c, emailButton, emailLayout, escapeHtml, headingFont } from "@/lib/email-layout";
import type { Locale } from "@/lib/i18n/config";
import { emailWords } from "@/lib/i18n/emails";
import { fmt } from "@/lib/i18n/format";
import { resultsText } from "@/lib/i18n/results-text";

/**
 * The "voting has closed" email, drawn like the results page: the title, who
 * the group picked, then every option as a card with its place, stat and bar.
 * Full standings go in the email itself, so it stands alone even if the poll
 * is later deleted — the link is a convenience, not a dependency.
 */
export function closingEmail({
  to,
  pollId,
  title,
  resultsUrl,
  calendarUrl,
  tally,
  options,
  unsubscribeUrl,
  locale = "en",
}: {
  to: string;
  pollId: string;
  title: string;
  resultsUrl: string;
  /** The .ics of the winning date. Null for a password poll, whose file
   * needs the password; Google Calendar's link carries the event itself. */
  calendarUrl: string | null;
  tally: TallyResult;
  options: Pick<PollOption, "id" | "metadata">[];
  /** Stops every Pickly poll email to this address, results included. */
  unsubscribeUrl: string;
  /** The recipient's language: the voter's, or the poll's for its creator. */
  locale?: Locale;
}) {
  const w = emailWords(locale).closing;
  // Date options are stored with an English title; stats are English too.
  const words = resultsText(locale, options);
  const votes = words.votes(tally.ballotCount);
  const titleOf = words.title;
  const statOf = (r: (typeof tally.rows)[number]) => (locale === "en" ? r.stat : words.stat(r));
  const winners = new Set(tally.ballotCount > 0 ? tally.winnerOptionIds : []);
  const leader = tally.rows.find((r) => winners.has(r.optionId));
  const tied = winners.size > 1;
  const none = locale === "en" ? noneOfTheseLine(tally, options) : words.none(tally);
  const imageOf = new Map(options.map((o) => [o.id, o.metadata.imageUrl]));
  const event = winningDateEvent({ pollId, title, resultsUrl, closed: true, tally, options });
  const calendarLinks = event
    ? [
        ...(calendarUrl ? [{ label: w.addToCalendar, href: calendarUrl }] : []),
        { label: "Google Calendar", href: googleCalendarUrl(event) },
      ]
    : [];

  const outcome =
    tally.ballotCount === 0
      ? w.nobodyVoted
      : tied
        ? w.tie
        : leader
          ? fmt(w.picked, { title: titleOf(leader) }).replace(/\.\.$/, ".") // "nov." ends the sentence too
          : "";
  const [pickedBefore, pickedAfter] = w.picked.split("{title}");

  // Plain text for clients that don't render HTML.
  const text = [
    fmt(w.closedOn, { title }),
    "",
    outcome,
    tally.ballotCount === 0
      ? ""
      : tally.rows
          .map((r) => `${r.rank}. ${titleOf(r)} — ${statOf(r)}${winners.has(r.optionId) ? `  ← ${w.winner}` : ""}`)
          .join("\n"),
    ...(none ? [none] : []),
    ...(calendarLinks.length ? ["", ...calendarLinks.map((l) => `${l.label}: ${l.href}`)] : []),
    "",
    `${w.seeLive}: ${resultsUrl}`,
    "",
    w.deleted,
    `${w.never}: ${unsubscribeUrl}`,
  ].join("\n");

  const rows = tally.rows
    .map((r) => {
      const leading = winners.has(r.optionId);
      const width = Math.max(r.share * 100, tally.ballotCount ? 2 : 0).toFixed(1);
      const image = imageOf.get(r.optionId);
      return `
        <tr><td style="padding: 0 0 10px">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse: separate; background: ${c.surface}; border: 1px solid ${leading ? c.highlight : c.border}; border-radius: 12px">
            <tr>
              <td width="28" valign="middle" style="padding: 14px 0 14px 14px">
                <div style="width: 28px; height: 28px; line-height: 28px; border-radius: 14px; text-align: center; font-size: 12px; font-weight: 700; background: ${leading ? c.highlight : c.muted}; color: ${leading ? c.highlightForeground : c.mutedForeground}">${r.rank}</div>
              </td>
              ${
                image
                  ? `<td width="40" valign="middle" style="padding: 14px 0 14px 12px">
                <img src="${escapeHtml(image)}" width="40" height="40" alt="" style="display: block; width: 40px; height: 40px; border-radius: 8px; object-fit: cover">
              </td>`
                  : ""
              }
              <td valign="middle" style="padding: 14px 14px 14px 12px">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="font-size: 14px; font-weight: 500; color: ${c.foreground}">${escapeHtml(titleOf(r))}${
                      leading ? ` <span style="color: ${c.highlightInk}">&#128081;</span>` : ""
                    }</td>
                    <td align="right" style="font-size: 14px; font-weight: 600; color: ${c.foreground}; white-space: nowrap; padding-left: 8px">${escapeHtml(statOf(r))}</td>
                  </tr>
                  <tr><td colspan="2" style="padding-top: 8px">
                    <div style="height: 8px; background: ${c.muted}; border-radius: 4px; font-size: 0; line-height: 0">
                      <div style="width: ${width}%; height: 8px; background: ${leading ? c.highlight : c.primary}; border-radius: 4px; font-size: 0; line-height: 0">&nbsp;</div>
                    </div>
                  </td></tr>
                </table>
              </td>
            </tr>
          </table>
        </td></tr>`;
    })
    .join("");

  const html = emailLayout({
    lang: locale,
    preheader: outcome,
    content: `
        <tr><td style="padding: 0 0 12px">
          <span style="display: inline-block; padding: 4px 8px; border-radius: 6px; background: ${c.muted}; color: ${c.mutedForeground}; font-size: 12px; font-weight: 600">${escapeHtml(w.closed)}</span>
          <span style="padding-left: 10px; font-size: 14px; color: ${c.mutedForeground}">${votes}</span>
        </td></tr>

        <tr><td style="padding: 0 0 8px; font-family: ${headingFont}; font-size: 30px; line-height: 1.15; font-weight: 700; letter-spacing: -0.025em; color: ${c.foreground}">${escapeHtml(title)}</td></tr>

        <tr><td style="padding: 0 0 24px; font-size: 18px; line-height: 1.4; color: ${c.mutedForeground}">${
          !tied && leader && tally.ballotCount > 0
            ? `${escapeHtml(pickedBefore)}<strong style="font-weight: 600; color: ${c.foreground}">${escapeHtml(titleOf(leader))}</strong>${escapeHtml(titleOf(leader).endsWith(".") ? pickedAfter.replace(/^\./, "") : pickedAfter)}`
            : escapeHtml(outcome)
        }</td></tr>

        ${
          calendarLinks.length
            ? `<tr><td style="padding: 0 0 24px; font-size: 14px">${calendarLinks
                .map((l) => `<a href="${escapeHtml(l.href)}" style="color: ${c.primary}; font-weight: 600; text-decoration: underline">${escapeHtml(l.label)}</a>`)
                .join(` <span style="color: ${c.mutedForeground}">&middot;</span> `)}</td></tr>`
            : ""
        }

        ${tally.ballotCount === 0 ? "" : `<tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table></td></tr>`}
        ${none ? `<tr><td style="padding: 4px 0 0; font-size: 14px; color: ${c.mutedForeground}">${escapeHtml(none)}</td></tr>` : ""}

        <tr><td style="padding: 14px 0 32px">
          ${emailButton(resultsUrl, w.seeLive)}
        </td></tr>
`,
    footer: `${escapeHtml(fmt(w.footer, { email: to }))} <a href="${escapeHtml(unsubscribeUrl)}" style="color: ${c.mutedForeground}">${escapeHtml(w.never)}</a>`,
  });

  return { to, subject: fmt(w.subject, { title }), text, html, headers: { "List-Unsubscribe": `<${unsubscribeUrl}>` } };
}
