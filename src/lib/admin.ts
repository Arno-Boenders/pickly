import "server-only";
import type { AuthUser } from "@/lib/auth";

/** Signed-in accounts listed in ADMIN_EMAILS (comma-separated) run Pickly:
 * they see /stats and switch features between free and Pro there. */
export function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
}

export function isAdmin(user: Pick<AuthUser, "email" | "emailVerified"> | null): boolean {
  return Boolean(user?.emailVerified && adminEmails().includes(user.email.toLowerCase()));
}
