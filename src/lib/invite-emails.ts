import { actionEmail } from "@/lib/account-emails";
import type { EmailMessage } from "@/lib/email";
import type { Locale } from "@/lib/i18n/config";
import { emailWords } from "@/lib/i18n/emails";
import { fmt } from "@/lib/i18n/format";

type InviteEmail = {
  to: string;
  /** The creator's address: named in the email, and where replies go. */
  from: string;
  title: string;
  url: string;
  unsubscribeUrl: string;
  /** The poll's language (its creator's). */
  locale?: Locale;
};

function build(invite: InviteEmail, kind: "invite" | "nudge"): EmailMessage {
  const { to, from, title, url, unsubscribeUrl, locale = "en" } = invite;
  const w = emailWords(locale).invite;
  const footer = fmt(w.footer, { from });
  const [subject, intro, text] =
    kind === "invite" ? [w.inviteSubject, w.inviteIntro, w.inviteText] : [w.nudgeSubject, w.nudgeIntro, w.nudgeText];
  return {
    to,
    subject: fmt(subject, { title }),
    text: `${fmt(text, { from, title })}\n\n${url}\n\n${footer}\n${w.unsubscribeText}: ${unsubscribeUrl}`,
    html: actionEmail({ heading: title, intro: fmt(intro, { from }), action: w.voteNow, url, footer, unsubscribeUrl, locale }),
    replyTo: from,
    headers: { "List-Unsubscribe": `<${unsubscribeUrl}>` },
  };
}

export function inviteEmail(invite: InviteEmail): EmailMessage {
  return build(invite, "invite");
}

export function nudgeEmail(invite: InviteEmail): EmailMessage {
  return build(invite, "nudge");
}
