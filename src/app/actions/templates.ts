"use server";

import { revalidatePath } from "next/cache";
import { getPollVoters } from "@/lib/poll-data";
import { z } from "zod";
import { and, asc, count, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { options, polls, pollTemplates } from "@/db/schema";
import { pollTemplateSchema, saveTemplateSchema, templateNameSchema, type PollTemplateInput } from "@/lib/schemas";
import { fromOptionRow } from "@/lib/options";
import { FREE_TEMPLATE_LIMIT } from "@/lib/limits";
import { getPlan } from "@/lib/plan";
import { getUser, type AuthUser } from "@/lib/auth";
import { onlyOwnImages } from "@/lib/image-store";

export type TemplateActionResult = { error?: string };

const idSchema = z.string().uuid();

const SIGN_IN_ERROR = "Sign in to save templates.";

/** Saves the create form as it stands. */
export async function saveTemplate(input: unknown): Promise<TemplateActionResult> {
  const parsed = saveTemplateSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid template." };
  }

  const user = await getUser();
  if (!user) return { error: SIGN_IN_ERROR };

  return insertTemplate(user, parsed.data.name, parsed.data.template);
}

/** Saves one of your own polls, minus its dates and reminders, as a template. */
export async function savePollAsTemplate(pollId: unknown): Promise<TemplateActionResult> {
  const parsedId = idSchema.safeParse(pollId);
  if (!parsedId.success) return { error: "Unknown poll." };

  const user = await getUser();
  if (!user) return { error: SIGN_IN_ERROR };

  // Only your own polls.
  const db = getDb();
  const [[poll], pollOptions] = await Promise.all([
    db
      .select()
      .from(polls)
      .where(and(eq(polls.id, parsedId.data), eq(polls.owner_id, user.id))),
    db.select().from(options).where(eq(options.poll_id, parsedId.data)).orderBy(asc(options.position)),
  ]);
  if (!poll) return { error: "Unknown poll." };

  const template = pollTemplateSchema.safeParse({
    title: poll.title,
    description: poll.description ?? "",
    pollType: poll.poll_type,
    // Approved voter suggestions are part of the poll now, so they come along.
    options: pollOptions.map((o, i) => fromOptionRow(o, i)),
    maxSelections: poll.max_selections,
    allowVoterEmails: poll.allow_voter_emails,
    allowSuggestions: poll.allow_suggestions,
    // A regular group keeps its names.
    showVoters: poll.show_voters,
    voterNames: poll.show_voters ? (await getPollVoters(poll.id)).map((v) => v.name) : [],
  });
  if (!template.success) {
    return { error: "This poll can't be saved as a template." };
  }

  return insertTemplate(user, poll.title.slice(0, 100), template.data);
}

export async function renameTemplate(id: unknown, name: unknown): Promise<TemplateActionResult> {
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { error: "Unknown template." };
  const parsedName = templateNameSchema.safeParse(name);
  if (!parsedName.success) return { error: parsedName.error.issues[0]?.message };

  const user = await getUser();
  if (!user) return { error: SIGN_IN_ERROR };

  const renamed = await getDb()
    .update(pollTemplates)
    .set({ name: parsedName.data })
    .where(and(eq(pollTemplates.id, parsedId.data), eq(pollTemplates.owner_id, user.id)))
    .returning({ id: pollTemplates.id });
  if (renamed.length === 0) return { error: "Could not rename the template." };
  revalidatePath("/my-polls");
  return {};
}

export async function deleteTemplate(id: unknown): Promise<TemplateActionResult> {
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { error: "Unknown template." };

  const user = await getUser();
  if (!user) return { error: SIGN_IN_ERROR };

  const deleted = await getDb()
    .delete(pollTemplates)
    .where(and(eq(pollTemplates.id, parsedId.data), eq(pollTemplates.owner_id, user.id)))
    .returning({ id: pollTemplates.id });
  if (deleted.length === 0) return { error: "Could not delete the template." };
  revalidatePath("/my-polls");
  return {};
}

async function insertTemplate(
  user: AuthUser,
  name: string,
  template: PollTemplateInput,
): Promise<TemplateActionResult> {
  if (!(await onlyOwnImages(template.options))) return { error: "Pictures have to be uploaded here. Add them again with the image button." };

  const plan = await getPlan(user);

  if (plan !== "pro") {
    const [{ n }] = await getDb()
      .select({ n: count() })
      .from(pollTemplates)
      .where(eq(pollTemplates.owner_id, user.id));
    if (n >= FREE_TEMPLATE_LIMIT) {
      return {
        error: `Free accounts can have ${FREE_TEMPLATE_LIMIT} templates. Delete one from “My polls” to make room.`,
      };
    }
  }

  try {
    await getDb().insert(pollTemplates).values({ owner_id: user.id, name, payload: template });
  } catch {
    return { error: "Could not save the template. Please try again." };
  }

  revalidatePath("/my-polls");
  return {};
}
