"use server";

import { z } from "zod";
import type { SealedLiveQuery } from "@neon/realtime/server";
import { sealBallots } from "@/lib/realtime";
import type { Ballot } from "@/lib/types";

/**
 * A fresh capability for the results page's live ballots, before the current
 * one expires. Throws when it can't have one, so the page's subscription
 * gives up and the page falls back to polling.
 */
export async function renewLiveBallots(pollId: unknown): Promise<SealedLiveQuery<Ballot>> {
  const live = await sealBallots(z.string().parse(pollId));
  if (!live) throw new Error("Live results aren't available for this poll.");
  return live.query;
}
