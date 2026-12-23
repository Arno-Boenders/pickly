import "server-only";
import { cookies } from "next/headers";
import { hashPassword, verifyPassword } from "better-auth/crypto";
import { isInviteTo } from "@/lib/invites";
import { canManagePoll } from "@/lib/poll-access";
import { sameSignature, sign } from "@/lib/signing";

/**
 * Password-protected polls. The password is a shared code the creator sends
 * along with the link, so it's stored hashed like an account password and
 * never shown again. Typing it once unlocks the poll in that browser: the
 * `pickly_unlocked` cookie holds a signature per poll, tied to the current
 * hash, so changing the password locks everyone out again.
 *
 * Without the password the poll's title, options, results and link preview
 * stay hidden. The creator never needs it, and nor does anyone opening their
 * email invite.
 */

const COOKIE = "pickly_unlocked";
const MAX_TRACKED = 50;
const THIRTY_DAYS = 60 * 60 * 24 * 30;

type Locked = { id: string; owner_id: string | null; password_hash: string | null };

export function hashPollPassword(password: string): Promise<string> {
  return hashPassword(password);
}

export function checkPollPassword(passwordHash: string, password: string): Promise<boolean> {
  return verifyPassword({ hash: passwordHash, password });
}

function unlockSignature(poll: { id: string; password_hash: string }): string {
  return sign("unlock", `${poll.id}:${poll.password_hash}`);
}

async function unlockedPolls(): Promise<Record<string, string>> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? Object.fromEntries(Object.entries(parsed).filter(([, v]) => typeof v === "string"))
      : {};
  } catch {
    return {};
  }
}

/** Remembers that this browser may open the poll. Server Actions only. */
export async function rememberUnlocked(poll: { id: string; password_hash: string }): Promise<void> {
  const others = Object.entries(await unlockedPolls()).filter(([id]) => id !== poll.id);
  // Newest first, so the oldest unlocks drop off past the cap.
  const next = Object.fromEntries([[poll.id, unlockSignature(poll)], ...others].slice(0, MAX_TRACKED));
  (await cookies()).set(COOKIE, JSON.stringify(next), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: THIRTY_DAYS,
  });
}

/**
 * Whether this request may see the poll: it has no password, or this
 * browser unlocked it, or it's the creator, or `inviteToken` is an invite
 * to it.
 */
export async function hasPollAccess(poll: Locked, inviteToken?: string | null): Promise<boolean> {
  const { password_hash } = poll;
  if (!password_hash) return true;
  const given = (await unlockedPolls())[poll.id];
  if (given && sameSignature(unlockSignature({ id: poll.id, password_hash }), given)) return true;
  if (await canManagePoll(poll)) return true;
  return isInviteTo(poll.id, inviteToken);
}
