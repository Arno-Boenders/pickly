import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/** HMAC signatures for values handed to browsers (invite links, unsubscribe
 * links, unlocked polls), so they can be checked without being stored. */

/** The key for every signature and salted hash handed out or stored. In
 * production it must be set: the fallback is public, so anyone could forge
 * links and creator cookies with it. */
export function hashSecret(): string {
  const secret = process.env.VOTE_HASH_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") throw new Error("VOTE_HASH_SECRET is not set");
  return "dev-only-insecure-salt";
}

export function sign(purpose: string, value: string): string {
  return createHmac("sha256", hashSecret()).update(`${purpose}:${value}`).digest("base64url");
}

export function sameSignature(expected: string, given: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}
