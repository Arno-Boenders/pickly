import type { Metadata } from "next";
import { NewPoll } from "@/components/new-poll";
import { localePath } from "@/lib/i18n/config";
import { getDictionary, getLocale } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const d = (await getDictionary(locale)).createPage;
  return {
    title: d.title,
    description: d.description,
    // The home page shows the same form, and ?template= and ?starter= links
    // are only pre-filled copies of it.
    alternates: { canonical: localePath(locale, "/") },
  };
}

export default async function CreatePollPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { template, starter } = await searchParams;
  const locale = await getLocale();
  const d = await getDictionary(locale);

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-8 pb-20 sm:px-6 sm:pt-12">
      <NewPoll
        heading={d.nav.newPoll}
        templateId={typeof template === "string" ? template : null}
        starterId={typeof starter === "string" ? starter : null}
        returnTo={localePath(locale, "/create")}
      />
    </main>
  );
}
