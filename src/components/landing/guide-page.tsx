import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { GUIDES } from "@/lib/use-cases";

/** The shared layout of the explainer articles: one readable column. */
export function GuidePage({
  title,
  lede,
  cta,
  children,
}: {
  /** This guide's own path. */
  path: (typeof GUIDES)[number]["href"];
  title: string;
  lede: string;
  cta: { label: string; href: string };
  children: React.ReactNode;
}) {
  return (
    <main className="flex-1">
      <article className="stagger mx-auto w-full max-w-2xl px-4 pt-14 pb-16 sm:px-6 md:pt-20">
        <h1 className="text-[clamp(2.25rem,5vw,3.5rem)] leading-[1.05] font-bold tracking-[-0.035em]">
          {title}
        </h1>
        <p className="mt-6 text-xl leading-relaxed text-muted-foreground">{lede}</p>
        <div className="mt-12 flex flex-col gap-12">{children}</div>
        <Button render={<Link href={cta.href} />} size="lg" className="mt-12">
          {cta.label} <ArrowRight />
        </Button>
      </article>
    </main>
  );
}

/** One titled part of a guide; paragraphs and lists inside get body styling. */
export function GuideSection({
  heading,
  id,
  children,
}: {
  heading: string;
  /** Anchor to link to this section. */
  id?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="reveal scroll-mt-24">
      <h2 className="text-2xl leading-tight font-bold tracking-[-0.025em] md:text-3xl">{heading}</h2>
      <div className="mt-4 flex flex-col gap-4 text-lg leading-relaxed text-muted-foreground [&_a]:font-medium [&_a]:text-foreground [&_a]:underline [&_a]:underline-offset-4 [&_li]:pl-1 [&_ol]:list-decimal [&_ol]:pl-6 [&_strong]:font-semibold [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:pl-6 [&_li+li]:mt-2">
        {children}
      </div>
    </section>
  );
}
