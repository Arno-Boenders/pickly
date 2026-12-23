import { getAuth } from "@/lib/better-auth";

// Better Auth's endpoints: the email confirmation and password-reset links
// land here, as do session reads and sign-in-provider callbacks.
export function GET(request: Request) {
  return getAuth().handler(request);
}

// Signing in, signing up and password resets run through server actions
// (src/app/actions/auth.ts), which keep their own rate limits. Posting to
// Better Auth's endpoints for those directly would skip them, so the only
// POSTs let through are provider callbacks that answer by form post.
export function POST(request: Request) {
  if (!new URL(request.url).pathname.startsWith("/api/auth/callback/")) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  return getAuth().handler(request);
}
