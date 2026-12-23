import type { Metadata } from "next";
import Link from "next/link";
import { StarterCard } from "@/components/starter-card";
import { getStarter, STARTER_GROUPS } from "@/lib/starters";
import { localePath } from "@/lib/i18n/config";
import { getDictionary, getLocale, localeAlternates } from "@/lib/i18n/server";
import { rich } from "@/lib/i18n/rich";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const d = (await getDictionary(locale)).templates;
  return { title: d.metaTitle, description: d.description, alternates: localeAlternates(locale, "/templates") };
}

export default async function TemplatesPage() {
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  const d = dict.templates;
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-8 pb-20 sm:px-6 sm:pt-12">
      <div className="stagger mb-12 max-w-2xl">
        <h1 className="text-3xl leading-tight font-bold tracking-[-0.025em] sm:text-4xl">{d.heading}</h1>
        <p className="mt-2 text-muted-foreground">
          {rich(d.intro, {
            link: (text) => (
              <Link href={localePath(locale, "/create")} className="underline underline-offset-4 hover:text-foreground">
                {text}
              </Link>
            ),
          })}
        </p>
      </div>
      <div className="flex flex-col gap-12">
        {STARTER_GROUPS.map((group, i) => (
          <section key={group.key} aria-labelledby={`group-${i}`}>
            <h2 id={`group-${i}`} className="reveal text-xl font-bold tracking-[-0.02em]">
              {d.groups[group.key]}
            </h2>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {group.ids.map((id) => (
                <li key={id} className="reveal">
                  <StarterCard starter={getStarter(id, undefined, locale)!} dict={dict} locale={locale} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
