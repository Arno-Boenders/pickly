import type { CSSProperties } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { StarterId } from "@/lib/starters";
import type { USE_CASES } from "@/lib/use-cases";
import { localePath } from "@/lib/i18n/config";
import { getDictionary, getLocale } from "@/lib/i18n/server";

export type UseCaseContent = {
  /** Which `/create?starter=` the buttons open. */
  starter: StarterId;
  /** This page's own path. */
  path: (typeof USE_CASES)[number]["href"];
  title: string;
  intro: string;
  cta: string;
  /** Shown beside the intro on wide screens, below it on phones. */
  visual: React.ReactNode;
  steps: { title: string; body: string }[];
  sections: { heading: string; body: React.ReactNode; aside?: React.ReactNode }[];
  faq: { q: string; a: string }[];
};

/** The shared layout of the use-case landing pages. */
export async function UseCasePage({ content }: { content: UseCaseContent }) {
  const locale = await getLocale();
  const d = (await getDictionary(locale)).landing;
  const createHref = localePath(locale, `/create?starter=${content.starter}`);
  return (
    <main className="flex-1">
      <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 pt-14 pb-20 sm:px-6 md:grid-cols-2 md:gap-10 md:pt-24 md:pb-24 lg:gap-16">
        <div className="stagger flex flex-col items-start">
          <h1 className="text-[clamp(2.5rem,5vw,4rem)] leading-[1.02] font-bold tracking-[-0.035em]">
            {content.title}
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-muted-foreground">{content.intro}</p>
          <Button render={<Link href={createHref} />} size="lg" className="mt-9">
            {content.cta} <ArrowRight />
          </Button>
          <p className="mt-5 text-sm text-muted-foreground">
            {d.freeNote}
          </p>
        </div>
        <div className="rise" style={{ "--rise-delay": "200ms" } as CSSProperties}>
          {content.visual}
        </div>
      </section>

      <section className="border-t border-border bg-surface">
        <div className="reveal mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 md:py-24">
          <h2 className="text-3xl leading-tight font-bold tracking-[-0.03em] md:text-4xl">{d.howItWorks}</h2>
          <div className="mt-6 flex max-w-2xl flex-col gap-4 text-lg leading-relaxed text-muted-foreground">
            {content.steps.map((step) => (
              <p key={step.title}>
                <strong className="font-semibold text-foreground">{step.title}.</strong> {step.body}
              </p>
            ))}
          </div>
        </div>
      </section>

      {content.sections.map((section, i) => (
        <section
          key={section.heading}
          className={i % 2 === 1 ? "border-y border-border bg-surface" : undefined}
        >
          <div
            className={`reveal mx-auto grid w-full max-w-6xl gap-12 px-4 py-20 sm:px-6 md:gap-10 md:py-24 lg:gap-16 ${section.aside ? "items-center md:grid-cols-2" : ""}`}
          >
            <div className="max-w-2xl">
              <h2 className="text-3xl leading-tight font-bold tracking-[-0.03em] md:text-4xl">
                {section.heading}
              </h2>
              <div className="mt-4 flex flex-col gap-4 text-lg leading-relaxed text-muted-foreground">
                {section.body}
              </div>
            </div>
            {section.aside}
          </div>
        </section>
      ))}

      <section className="mx-auto w-full max-w-3xl px-4 py-20 sm:px-6 md:py-24">
        <h2 className="reveal text-3xl leading-tight font-bold tracking-[-0.03em] md:text-4xl">{d.questions}</h2>
        <dl className="mt-8 flex flex-col divide-y divide-border border-y border-border">
          {content.faq.map((item) => (
            <div key={item.q} className="reveal py-6">
              <dt className="font-semibold">{item.q}</dt>
              <dd className="mt-2 leading-relaxed text-muted-foreground">{item.a}</dd>
            </div>
          ))}
        </dl>
        <Button render={<Link href={createHref} />} size="lg" className="mt-10">
          {content.cta} <ArrowRight />
        </Button>
      </section>
    </main>
  );
}
