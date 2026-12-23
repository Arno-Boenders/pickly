import "server-only";
import { cookies } from "next/headers";
import { sameSignature, sign } from "@/lib/signing";

const COOKIE = "pickly_created";
const MAX_TRACKED = 50;
const ONE_YEAR = 60 * 60 * 24 * 365;

/** Each entry is `pollId.signature`. Poll ids are public (they're in every
 * share link), so the signature is what proves this browser created the
 * poll; an id without a valid signature is ignored. */
function entry(pollId: string): string {
  return `${pollId}.${sign("created", pollId)}`;
}

function verifiedId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const dot = value.indexOf(".");
  if (dot < 1) return null;
  const id = value.slice(0, dot);
  return sameSignature(sign("created", id), value.slice(dot + 1)) ? id : null;
}

/** Poll ids this browser created, newest first. Lets a creator manage an
 * anonymous poll and claim it after signing up. httpOnly so only the server
 * reads it. */
export async function getCreatedPollIds(): Promise<string[]> {
  const store = await cookies();
  const raw = store.get(COOKIE)?.value;
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(verifiedId).filter((id): id is string => id !== null);
  } catch {
    return [];
  }
}

export async function rememberCreatedPoll(pollId: string): Promise<void> {
  const store = await cookies();
  const existing = await getCreatedPollIds();
  const next = [pollId, ...existing.filter((id) => id !== pollId)].slice(0, MAX_TRACKED);
  store.set(COOKIE, JSON.stringify(next.map(entry)), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: ONE_YEAR,
  });
}
