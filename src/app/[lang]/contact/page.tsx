import type { Metadata } from "next";
import Link from "next/link";
import { ContactForm } from "@/components/contact-form";
import { localePath } from "@/lib/i18n/config";
import { getDictionary, getLocale, localeAlternates } from "@/lib/i18n/server";
import { rich } from "@/lib/i18n/rich";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const d = (await getDictionary(locale)).contact;
  return { title: d.title, description: d.description, alternates: localeAlternates(locale, "/contact") };
}

export default async function ContactPage() {
  const locale = await getLocale();
  const d = (await getDictionary(locale)).contact;
  return (
    <main className="stagger mx-auto w-full max-w-xl flex-1 px-4 pt-12 pb-20 sm:px-6 md:pt-20">
      <h1 className="text-4xl leading-tight font-bold tracking-[-0.03em] md:text-5xl">{d.title}</h1>
      <p className="mt-4 mb-10 text-lg text-muted-foreground">
        {rich(d.intro, {
          link: (text) => (
            <Link href={localePath(locale, "/privacy")} className="font-medium text-foreground underline underline-offset-4">
              {text}
            </Link>
          ),
        })}
      </p>
      <ContactForm />
    </main>
  );
}
