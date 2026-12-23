import type { Metadata } from "next";
import Link from "next/link";
import { verifyUnsubscribe } from "@/lib/invites";
import { unsubscribe } from "@/app/actions/unsubscribe";
import { Button } from "@/components/ui/button";
import { localePath } from "@/lib/i18n/config";
import { getDictionary, getLocale } from "@/lib/i18n/server";
import { rich } from "@/lib/i18n/rich";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).links.unsubscribeTitle, robots: { index: false } };
}

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { e, s, done } = await searchParams;
  const email = verifyUnsubscribe(e, s);
  const d = (await getDictionary()).links;
  const home = localePath(await getLocale(), "/");

  return (
    <main className="stagger mx-auto flex w-full max-w-xl flex-1 flex-col items-start gap-4 px-4 pt-8 pb-16 sm:pt-12">
      {done ? (
        <>
          <h1 className="text-3xl leading-tight font-bold tracking-[-0.025em]">{d.unsubscribed}</h1>
          <p className="text-muted-foreground">{d.unsubscribedBody}</p>
          <Button render={<Link href={home} />}>{d.goToPickly}</Button>
        </>
      ) : email ? (
        <>
          <h1 className="text-3xl leading-tight font-bold tracking-[-0.025em]">{d.stopEmails}</h1>
          <p className="text-muted-foreground">{rich(d.stopEmailsBody, { b: (text) => <strong className="text-foreground">{text}</strong> }, { email })}</p>
          <form action={unsubscribe}>
            <input type="hidden" name="e" value={e as string} />
            <input type="hidden" name="s" value={s as string} />
            <Button type="submit">{d.unsubscribe}</Button>
          </form>
        </>
      ) : (
        <>
          <h1 className="text-3xl leading-tight font-bold tracking-[-0.025em]">{d.linkBroken}</h1>
          <p className="text-muted-foreground">{d.unsubscribeBroken}</p>
          <Button render={<Link href={home} />}>{d.goToPickly}</Button>
        </>
      )}
    </main>
  );
}
