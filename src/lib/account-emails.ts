import { c, emailButton, emailLayout, escapeHtml, headingFont } from "@/lib/email-layout";
import type { Locale } from "@/lib/i18n/config";
import { emailWords } from "@/lib/i18n/emails";
import { fmt } from "@/lib/i18n/format";

/**
 * A heading, a line of explanation and one button, plus the raw link for
 * clients that block buttons or mangle them in previews.
 */
export function actionEmail({
  heading,
  intro,
  action,
  url,
  footer,
  unsubscribeUrl,
  locale = "en",
}: {
  heading: string;
  intro: string;
  action: string;
  url: string;
  footer: string;
  /** Adds an "Unsubscribe" link after the footer. */
  unsubscribeUrl?: string;
  locale?: Locale;
}) {
  const w = emailWords(locale);
  return emailLayout({
    lang: locale,
    preheader: intro,
    content: `
        <tr><td style="padding: 0 0 8px; font-family: ${headingFont}; font-size: 30px; line-height: 1.15; font-weight: 700; letter-spacing: -0.025em; color: ${c.foreground}">${escapeHtml(heading)}</td></tr>

        <tr><td style="padding: 0 0 24px; font-size: 18px; line-height: 1.4; color: ${c.mutedForeground}">${escapeHtml(intro)}</td></tr>

        <tr><td style="padding: 0 0 24px">
          ${emailButton(url, action)}
        </td></tr>

        <tr><td style="padding: 0 0 32px; font-size: 13px; line-height: 1.5; color: ${c.mutedForeground}">
          ${escapeHtml(w.buttonNotWorking)}<br>
          <a href="${escapeHtml(url)}" style="color: ${c.primary}; word-break: break-all">${escapeHtml(url)}</a>
        </td></tr>
`,
    footer:
      escapeHtml(footer) +
      (unsubscribeUrl
        ? ` <a href="${escapeHtml(unsubscribeUrl)}" style="color: ${c.mutedForeground}">${escapeHtml(w.unsubscribe)}</a>`
        : ""),
  });
}

export function verificationEmail(url: string, locale: Locale = "en") {
  const w = emailWords(locale).verification;
  return {
    subject: w.subject,
    text: `${w.text}\n\n${url}\n\n${w.footer}`,
    html: actionEmail({ heading: w.heading, intro: w.intro, action: w.action, url, footer: w.footer, locale }),
  };
}

export function resetEmail(url: string, locale: Locale = "en") {
  const w = emailWords(locale).reset;
  return {
    subject: w.subject,
    text: `${w.text}\n\n${url}\n\n${w.footer}`,
    html: actionEmail({ heading: w.heading, intro: w.intro, action: w.action, url, footer: w.footer, locale }),
  };
}

/** Asks whoever owns an address typed into a poll whether they want its
 * results. The subject is fixed and the poll's title only appears quoted in
 * the body, so the person who typed the address can't choose what this says. */
export function resultsConfirmEmail({
  title,
  url,
  unsubscribeUrl,
  locale = "en",
}: {
  title: string;
  url: string;
  unsubscribeUrl: string;
  locale?: Locale;
}) {
  const w = emailWords(locale).resultsConfirm;
  // The title is the one thing in here someone else wrote: one short line.
  const shortTitle = title.replace(/\s+/g, " ").trim().slice(0, 80);
  const intro = fmt(w.intro, { title: shortTitle });
  return {
    subject: w.subject,
    text: `${intro}\n\n${w.text}\n${url}\n\n${w.footer}\n${w.never}: ${unsubscribeUrl}`,
    html: actionEmail({ heading: w.heading, intro, action: w.action, url, footer: w.footer, unsubscribeUrl, locale }),
    headers: { "List-Unsubscribe": `<${unsubscribeUrl}>` },
  };
}

/** Sent only to an address that confirmed, when someone asks to remove it. */
export function forgetEmailMessage(url: string, locale: Locale = "en") {
  const w = emailWords(locale).forget;
  return {
    subject: w.subject,
    text: `${w.intro}\n\n${w.text}\n${url}\n\n${w.footer}`,
    html: actionEmail({ heading: w.heading, intro: w.intro, action: w.action, url, footer: w.footer, locale }),
  };
}
