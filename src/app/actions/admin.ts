"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isAdmin } from "@/lib/admin";
import { getUser } from "@/lib/auth";
import { setProOnly } from "@/lib/plan-features";
import { GATED_FEATURE_KEYS, type GatedFeature } from "@/lib/pro-features";

const inputSchema = z.object({
  feature: z.enum(GATED_FEATURE_KEYS as [GatedFeature, ...GatedFeature[]]),
  proOnly: z.boolean(),
});

/** Switches a feature between free and Pro for everyone, right away. */
export async function setFeaturePlan(input: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isAdmin(await getUser())) return { ok: false, error: "Only an admin can do that." };
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Unknown feature." };

  try {
    await setProOnly(parsed.data.feature, parsed.data.proOnly);
  } catch (error) {
    console.error("[plan] saving plan_features failed", error);
    return { ok: false, error: "Could not save that. Try again." };
  }
  revalidatePath("/stats");
  return { ok: true };
}
