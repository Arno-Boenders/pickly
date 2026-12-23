import "server-only";
import { headers } from "next/headers";
import { getAuth } from "@/lib/better-auth";

/** `emailVerified` is false only for a Microsoft sign-in whose address was
 * never confirmed by email: that address proves nothing. */
export type AuthUser = { id: string; email: string; emailVerified: boolean };

/** The signed-in user, or null. Safe to call in Server Components. */
export async function getUser(): Promise<AuthUser | null> {
  // Headers first: it marks the page dynamic before anything touches the
  // database, which doesn't exist while Next prerenders (e.g. the 404 page).
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  return session ? { id: session.user.id, email: session.user.email, emailVerified: session.user.emailVerified } : null;
}
