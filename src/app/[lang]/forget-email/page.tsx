import type { Metadata } from "next";
import Link from "next/link";
import { removeEmailForm } from "@/app/actions/forget-email";
import { ForgetEmailConfirm, ForgetEmailRequest } from "@/components/forget-email";
import { Button } from "@/components/ui/button";
import { verifyForgetLink } from "@/lib/results-email";
import { localePath } from "@/lib/i18n/config";
import { getDictionary, getLocale } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).links.forgetTitle, robots: { index: false } };
}

export default async function ForgetEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { e, t, s, done } = await searchParams;
  const email = e || s ? verifyForgetLink(e, t, s) : null;
  const d = (await getDictionary()).links;

  return (
    <main className="stagger mx-auto flex w-full max-w-xl flex-1 flex-col items-start gap-4 px-4 pt-8 pb-16 sm:pt-12">
      {done ? (
        <>
          <h1 className="text-3xl leading-tight font-bold tracking-[-0.025em]">{d.forgetDone}</h1>
          <p className="text-muted-foreground">{d.forgetDoneBody}</p>
          <Button render={<Link href={localePath(await getLocale(), "/")} />}>{d.goToPickly}</Button>
        </>
      ) : email ? (
        <>
          <ForgetEmailConfirm e={e as string} t={t as string} s={s as string} email={email} />
          <noscript>
            <form action={removeEmailForm}>
              <input type="hidden" name="e" value={e as string} />
              <input type="hidden" name="t" value={t as string} />
              <input type="hidden" name="s" value={s as string} />
              <Button type="submit">{d.removeMine}</Button>
            </form>
          </noscript>
        </>
      ) : e || s ? (
        <>
          <h1 className="text-3xl leading-tight font-bold tracking-[-0.025em]">{d.linkBroken}</h1>
          <p className="text-muted-foreground">{d.forgetBroken}</p>
          <Button render={<Link href="/forget-email" />}>{d.newLink}</Button>
        </>
      ) : (
        <ForgetEmailRequest />
      )}
    </main>
  );
}
