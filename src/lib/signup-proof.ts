import "server-only";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { accounts, sessions } from "@/db/schema";
import { sameSignature, sign } from "@/lib/signing";

/**
 * Stops account pre-hijacking. Anyone can sign up someone else's address
 * with a password of their own (or sign in with Microsoft, whose address
 * proves nothing); the account then waits for that address to confirm it.
 * When the owner clicks the link, the sign-in methods added before that
 * click were added by whoever asked, so they're dropped, unless the click
 * comes from the browser that set them up: it holds this cookie (set on
 * sign-up, or on signing in with the right password while unconfirmed) or
 * is already signed in to the account.
 */
const COOKIE = "pickly_signup";
const SEVEN_DAYS = 60 * 60 * 24 * 7;

function proof(email: string): string {
  return sign("signup", email.trim().toLowerCase());
}

/** Server Actions only: this browser knows the account's password. */
export async function rememberSignUp(email: string): Promise<void> {
  (await cookies()).set(COOKIE, proof(email), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SEVEN_DAYS,
  });
}

function cookieFrom(request: Request, name: string): string | undefined {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return undefined;
}

/** Runs just before the address is marked confirmed. `sessionUserId` is
 * who the clicking browser is signed in as, if anyone. */
export async function keepOnlyProvenSignIns(
  user: { id: string; email: string },
  request: Request | undefined,
  sessionUserId: string | null,
): Promise<void> {
  const given = request && cookieFrom(request, COOKIE);
  if (given && sameSignature(proof(user.email), given)) return;
  if (sessionUserId === user.id) return;
  // Confirming signs the clicker in right after, with a fresh session.
  const db = getDb();
  await db.delete(sessions).where(eq(sessions.userId, user.id));
  await db.delete(accounts).where(eq(accounts.userId, user.id));
}
