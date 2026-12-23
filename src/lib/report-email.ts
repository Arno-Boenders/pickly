import "server-only";
import { c, emailButton, emailLayout, escapeHtml, headingFont } from "@/lib/email-layout";
import type { ReportReason } from "@/lib/schemas";

const REASON_TEXT: Record<ReportReason, string> = {
  images: "Inappropriate pictures",
  hateful: "Hateful or harassing",
  spam: "Spam or a scam",
  other: "Something else",
};

/** The note to whoever handles reports (REPORTS_EMAIL) about one poll. */
export function reportEmail({
  pollId,
  pollTitle,
  pollUrl,
  reason,
  details,
}: {
  pollId: string;
  pollTitle: string;
  pollUrl: string;
  reason: ReportReason;
  details?: string;
}) {
  const reasonText = REASON_TEXT[reason];
  const removal = `To remove it, run in the Neon SQL editor: delete from polls where id = '${pollId}';`;
  const subject = `Poll reported: ${pollTitle}`;
  const text = [
    `Someone reported the poll "${pollTitle}".`,
    `Reason: ${reasonText}`,
    details ? `Details: ${details}` : null,
    `Poll: ${pollUrl}`,
    "",
    removal,
  ]
    .filter((line) => line !== null)
    .join("\n");

  const html = emailLayout({
    preheader: `${reasonText}: ${pollTitle}`,
    content: `
        <tr><td style="padding: 0 0 8px; font-family: ${headingFont}; font-size: 26px; line-height: 1.2; font-weight: 700; letter-spacing: -0.025em; color: ${c.foreground}">A poll was reported</td></tr>

        <tr><td style="padding: 0 0 16px; font-size: 16px; line-height: 1.5; color: ${c.foreground}">
          <strong>${escapeHtml(pollTitle)}</strong><br>
          Reason: ${escapeHtml(reasonText)}${details ? `<br>Details: ${escapeHtml(details)}` : ""}
        </td></tr>

        <tr><td style="padding: 0 0 24px">
          ${emailButton(pollUrl, "Look at the poll")}
        </td></tr>

        <tr><td style="padding: 0 0 32px; font-size: 13px; line-height: 1.5; color: ${c.mutedForeground}">
          ${escapeHtml(removal)}
        </td></tr>
`,
    footer: "Sent because someone used “Report this poll” on Pickly.",
  });

  return { subject, text, html };
}
