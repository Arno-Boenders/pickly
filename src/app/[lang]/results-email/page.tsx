import type { Metadata } from "next";
import Link from "next/link";
import { confirmResults } from "@/app/actions/results-email";
import { Button } from "@/components/ui/button";
import { ResultsEmailConfirm } from "@/components/results-email-confirm";
import { verifyConfirmLink } from "@/lib/results-email";
import { localePath } from "@/lib/i18n/config";
import { getDictionary, getLocale } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).links.resultsTitle, robots: { index: false } };
}

export default async function ResultsEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { p, e, s: s_, done } = await searchParams;
  const link = verifyConfirmLink(p, e, s_);
  const d = (await getDictionary()).links;
  const donePoll = typeof done === "string" && /^[0-9a-f-]{36}$/.test(done) ? done : null;

  return (
    <main className="stagger mx-auto flex w-full max-w-xl flex-1 flex-col items-start gap-4 px-4 pt-8 pb-16 sm:pt-12">
      {donePoll ? (
        <>
          <h1 className="text-3xl leading-tight font-bold tracking-[-0.025em]">{d.resultsDone}</h1>
          <p className="text-muted-foreground">{d.resultsDoneBody}</p>
          <Button render={<Link href={`/p/${donePoll}/results`} />}>{d.resultsSoFar}</Button>
        </>
      ) : link ? (
        <>
          <ResultsEmailConfirm p={p as string} e={e as string} s={s_ as string} email={link.email} />
          <noscript>
            <form action={confirmResults}>
              <input type="hidden" name="p" value={p as string} />
              <input type="hidden" name="e" value={e as string} />
              <input type="hidden" name="s" value={s_ as string} />
              <Button type="submit">{d.resultsYes}</Button>
            </form>
          </noscript>
        </>
      ) : (
        <>
          <h1 className="text-3xl leading-tight font-bold tracking-[-0.025em]">{d.linkBroken}</h1>
          <p className="text-muted-foreground">{d.resultsBroken}</p>
          <Button render={<Link href={localePath(await getLocale(), "/")} />}>{d.goToPickly}</Button>
        </>
      )}
    </main>
  );
}
