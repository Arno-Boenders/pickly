import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { LogoMark } from "@/components/logo";
import { localePath } from "@/lib/i18n/config";
import { getDictionary, getLocale } from "@/lib/i18n/server";

/** The quiet "make your own" line under a poll, for voters who've never
 * heard of Pickly. */
export async function MadeWithPickly() {
  const locale = await getLocale();
  const d = (await getDictionary(locale)).vote;
  return (
    <p className="mt-12 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
      <LogoMark className="size-4" />
      <span>{d.madeWith}</span>
      <Link href={localePath(locale, "/")} className="inline-flex items-center gap-1 font-medium text-foreground underline-offset-4 hover:underline">
        {d.makeYourOwn} <ArrowRight className="size-3.5" aria-hidden />
      </Link>
    </p>
  );
}
