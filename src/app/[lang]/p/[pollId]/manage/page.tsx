import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ManageLinkConfirm } from "@/components/manage-link-confirm";
import { canManagePoll } from "@/lib/poll-access";
import { getPoll } from "@/lib/poll-data";
import { getDictionary } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).owner.manageTitle, robots: { index: false } };
}

/**
 * Where a poll's manage link lands: /p/[id]/manage#<key>. The key stays in the
 * fragment, which never reaches a server, a log or the analytics, and it takes
 * a click to use, so a link on another site can't slip a poll into someone's
 * browser (and from there into their account).
 */
export default async function ManagePollPage({ params }: { params: Promise<{ pollId: string }> }) {
  const { pollId } = await params;
  const poll = await getPoll(pollId);
  if (!poll) notFound();
  if (await canManagePoll(poll)) redirect(`/p/${pollId}`);
  const d = (await getDictionary()).owner;

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start gap-4 px-4 pt-8 pb-16 sm:pt-12">
      <h1 className="text-3xl leading-tight font-bold tracking-[-0.025em]">{d.manageQuestion}</h1>
      {/* A password-protected poll's title is for people who have the password. */}
      {!poll.password_hash && <p className="font-medium">{poll.title}</p>}
      <p className="text-muted-foreground">
        {d.manageBody}
      </p>
      <ManageLinkConfirm pollId={pollId} />
    </main>
  );
}
