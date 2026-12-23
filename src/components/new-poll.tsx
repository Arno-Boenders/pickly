import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { CreatePollForm } from "@/components/create-poll-form";
import { getDb } from "@/db";
import { pollTemplates } from "@/db/schema";
import { getUser } from "@/lib/auth";
import { getPlan } from "@/lib/plan";
import { getProOnly } from "@/lib/plan-features";
import { pollTemplateSchema, type PollTemplateInput } from "@/lib/schemas";
import { getStarter } from "@/lib/starters";
import { cn } from "@/lib/utils";
import { localePath } from "@/lib/i18n/config";
import { getDictionary, getLocale } from "@/lib/i18n/server";
import { fmt } from "@/lib/i18n/format";

/**
 * The create form with its heading and your saved templates. The home page
 * shows it blank; /create also takes ?template= and ?starter=.
 */
export async function NewPoll({
  heading,
  headingClassName,
  templateId = null,
  starterId = null,
  returnTo,
}: {
  heading: ReactNode;
  headingClassName?: string;
  templateId?: string | null;
  starterId?: string | null;
  /** Where signing in to save a template comes back to. */
  returnTo: string;
}) {
  const locale = await getLocale();
  const starter = getStarter(starterId, undefined, locale);
  const d = (await getDictionary(locale)).newPoll;
  const href = (path: string) => localePath(locale, path);
  const [introBefore, introAfter] = d.intro.split("{link}");

  const user = await getUser();
  const [plan, proOnly, templates] = await Promise.all([
    getPlan(user),
    getProOnly(),
    user
      ? getDb()
          .select({ id: pollTemplates.id, name: pollTemplates.name, payload: pollTemplates.payload })
          .from(pollTemplates)
          .where(eq(pollTemplates.owner_id, user.id))
          .orderBy(desc(pollTemplates.created_at))
      : Promise.resolve(null),
  ]);

  // Only your own templates are loaded, so a foreign id simply isn't found.
  // A payload that no longer fits the schema opens a blank form instead.
  const picked = templates?.find((t) => t.id === templateId);
  const parsed = picked ? pollTemplateSchema.safeParse(picked.payload) : null;
  const ownTemplate: PollTemplateInput | undefined = parsed?.success ? parsed.data : undefined;
  // Your own template wins when a link somehow carries both.
  const template = ownTemplate ?? starter?.template;

  return (
    <>
      <div className="mb-10">
        <h1 className={cn("rise text-3xl leading-tight font-bold tracking-[-0.025em] sm:text-4xl", headingClassName)}>
          {heading}
        </h1>
        <p className="rise mt-2 text-muted-foreground" style={{ "--rise-delay": "150ms" } as CSSProperties}>
          {ownTemplate && picked ? (
            fmt(d.fromOwnTemplate, { name: picked.name }, locale)
          ) : starter && !starter.blank ? (
            fmt(d.fromStarter, { name: starter.name }, locale)
          ) : starter ? (
            d.fromBlankStarter
          ) : (
            <>
              {introBefore}
              <Link href={href("/templates")} className="underline underline-offset-4 hover:text-foreground">
                {d.introLink}
              </Link>
              {introAfter}
            </>
          )}
        </p>
        {templateId && !ownTemplate && (
          <p className="mt-1 text-sm text-destructive">
            {d.templateMissing}
          </p>
        )}
        {templates && templates.length > 0 && (
          <nav aria-label={d.startFromLabel} className="mt-5 flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-muted-foreground">{d.startFrom}</span>
            {templates.map((t) => (
              <Link
                key={t.id}
                href={href(`/create?template=${t.id}`)}
                aria-current={t.id === picked?.id ? "true" : undefined}
                className={cn(
                  "flex h-8 max-w-60 items-center rounded-full border px-3 text-sm font-medium transition-colors",
                  t.id === picked?.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border-strong bg-surface hover:border-foreground/30",
                )}
              >
                <span className="truncate">{t.name}</span>
              </Link>
            ))}
            {picked && (
              <Link
                href={href("/create")}
                className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground"
              >
                {d.blankPoll}
              </Link>
            )}
          </nav>
        )}
      </div>
      <div className="rise" style={{ "--rise-delay": "250ms" } as CSSProperties}>
        {/* A new key resets the form when switching templates without leaving the page. */}
        <CreatePollForm
          key={picked?.id ?? (starter ? `starter-${starter.id}` : "blank")}
          isPro={plan === "pro"}
          proOnly={proOnly}
          signedIn={Boolean(user)}
          returnTo={starter ? href(`/create?starter=${starter.id}`) : returnTo}
          template={template}
          source={ownTemplate ? "template" : starter ? `starter:${starter.id}` : "blank"}
        />
      </div>
    </>
  );
}
