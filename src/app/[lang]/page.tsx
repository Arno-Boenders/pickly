import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { NewPoll } from "@/components/new-poll";
import { TypedText } from "@/components/landing/typed-text";
import { VotingStyles } from "@/components/landing/voting-styles";
import { ResultsPreview } from "@/components/landing/results-preview";
import { getStarter, type StarterId } from "@/lib/starters";
import { localePath } from "@/lib/i18n/config";
import { getDictionary, getLocale, localeAlternates } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const d = await getDictionary(locale);
  return {
    // Absolute: the "Pickly · %s" template would otherwise double the name.
    title: { absolute: d.meta.homeTitle },
    alternates: localeAlternates(locale, "/"),
  };
}

/** The templates the home page links to; the rest are on /templates. */
const HOME_STARTERS: StarterId[] = ["dinner", "restaurant", "date", "movie", "games"];

/** Straight to the form: most people typing the address already know Pickly. */
export default async function Home() {
  const locale = await getLocale();
  const d = (await getDictionary(locale)).home;
  const href = (path: string) => localePath(locale, path);
  return (
    <main className="flex-1">
      <section className="mx-auto w-full max-w-2xl px-4 pt-8 pb-20 sm:px-6 sm:pt-12">
        <NewPoll
          heading={<TypedText text={d.heading} mark={d.headingMark} />}
          headingClassName="sm:text-5xl"
          returnTo={href("/")}
        />
      </section>

      <section className="border-t border-border bg-surface">
        <div className="mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 md:py-28">
          <h2 className="reveal mb-12 text-4xl leading-tight font-bold tracking-[-0.03em] md:text-5xl">
            {d.stylesHeading}
          </h2>
          <div className="reveal">
            <VotingStyles />
          </div>
        </div>
      </section>

      <section className="border-t border-border">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-20 sm:px-6 md:grid-cols-2 md:py-28">
          <div className="reveal flex flex-col gap-4">
            <h2 className="text-4xl leading-tight font-bold tracking-[-0.03em] md:text-5xl">{d.liveHeading}</h2>
            <p className="text-lg text-muted-foreground">{d.liveBody}</p>
            <p className="text-sm text-muted-foreground">{d.liveShare}</p>
          </div>
          <div className="reveal flex justify-center rounded-2xl bg-primary-wash p-6 sm:p-10">
            <ResultsPreview />
          </div>
        </div>
      </section>

      <section className="border-t border-border bg-surface">
        <div className="reveal mx-auto flex w-full max-w-6xl flex-col items-start gap-4 px-4 py-16 sm:px-6 md:flex-row md:items-center md:justify-between md:py-20">
          <div className="flex max-w-xl flex-col gap-2">
            <h2 className="text-2xl leading-tight font-bold tracking-[-0.02em]">{d.assistantsHeading}</h2>
            <p className="text-muted-foreground">{d.assistantsBody}</p>
          </div>
          <Link
            href={href("/claude")}
            className="group flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-border-strong bg-background px-4 text-sm font-medium transition-[background-color,border-color] duration-200 ease-out-quint hover:border-primary hover:bg-primary-wash"
          >
            {d.assistantsLink}
            <ArrowRight className="size-4 transition-transform duration-200 ease-out-quint group-hover:translate-x-1" aria-hidden />
          </Link>
        </div>
      </section>

      <section className="border-t border-border">
        <div className="reveal mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 md:py-20">
          <h2 className="text-2xl leading-tight font-bold tracking-[-0.02em]">{d.templatesHeading}</h2>
          <ul className="mt-6 flex flex-wrap gap-2">
            {HOME_STARTERS.map((id) => (
              <li key={id}>
                <Link
                  href={href(`/create?starter=${id}`)}
                  className="flex h-10 items-center rounded-full border border-border-strong bg-surface px-4 text-sm font-medium transition-[background-color,border-color,box-shadow,translate] duration-200 ease-out-quint hover:-translate-y-0.5 hover:border-primary hover:bg-primary-wash hover:shadow-[var(--shadow-lift)] active:translate-y-0"
                >
                  {getStarter(id, undefined, locale)!.name}
                </Link>
              </li>
            ))}
            <li>
              <Link
                href={href("/templates")}
                className="group flex h-10 items-center gap-1.5 px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                {d.allTemplates}{" "}
                <ArrowRight
                  className="size-4 transition-transform duration-200 ease-out-quint group-hover:translate-x-1"
                  aria-hidden
                />
              </Link>
            </li>
          </ul>
        </div>
      </section>
    </main>
  );
}
