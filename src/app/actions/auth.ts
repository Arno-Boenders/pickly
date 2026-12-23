"use server";

import { z } from "zod";
import { headers } from "next/headers";
import { isAPIError } from "better-auth/api";
import { getAuth } from "@/lib/better-auth";
import { getClientIp, linkBrowserToAccount } from "@/lib/identity";
import { checkAuthEmailRateLimit, checkAuthRateLimit, checkSignInRateLimit, noteSignInResult } from "@/lib/ratelimit";
import { safeReturnPath } from "@/lib/sign-in";
import { rememberSignUp } from "@/lib/signup-proof";
import { enabledSocialProviders, type SocialProviderId } from "@/lib/social-providers";

const credentialsSchema = z.object({
  email: z.string().trim().email("Enter a valid email address").max(254),
  password: z.string().min(8, "Use at least 8 characters").max(72),
});

export type AuthResult = { error: string } | { ok: true; message?: string };

export async function signUp(input: unknown): Promise<AuthResult> {
  const parsed = credentialsSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check your details." };
  const ip = await getClientIp();
  if (!(await checkAuthRateLimit(ip)).success || !(await checkAuthEmailRateLimit("sign-up", parsed.data.email)).success) {
    return { error: TOO_MANY };
  }

  try {
    // Answers the same whether or not the address already has an account, so
    // sign-up can't be used to find out who uses Pickly.
    await getAuth().api.signUpEmail({
      body: {
        email: parsed.data.email,
        password: parsed.data.password,
        name: parsed.data.email,
        callbackURL: CONFIRMED_URL,
      },
      headers: await headers(),
    });
  } catch (error) {
    return { error: authErrorMessage(error) };
  }
  // Confirming from this browser keeps the password; from another it doesn't.
  await rememberSignUp(parsed.data.email);
  return { ok: true, message: "Check your email to confirm your account, then sign in." };
}

export async function signIn(input: unknown): Promise<AuthResult> {
  const parsed = credentialsSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check your details." };
  const ip = await getClientIp();
  if (!(await checkAuthRateLimit(ip)).success) return { error: TOO_MANY };
  if (!(await checkSignInRateLimit(ip, parsed.data.email)).success) {
    return { error: "Too many tries for this account. Wait an hour, or use “Forgot your password?” to set a new one." };
  }

  try {
    const { user } = await getAuth().api.signInEmail({
      body: { ...parsed.data, callbackURL: CONFIRMED_URL },
      headers: await headers(),
    });
    await noteSignInResult(parsed.data.email, true);
    // Votes cast here while signed out now follow the account to other devices.
    await linkBrowserToAccount(user.id);
  } catch (error) {
    if (isAPIError(error) && error.body?.code === "INVALID_EMAIL_OR_PASSWORD") await noteSignInResult(parsed.data.email, false);
    // Only reached with the right password, so this browser may confirm the
    // new link and keep it.
    if (isAPIError(error) && error.body?.code === "EMAIL_NOT_VERIFIED") await rememberSignUp(parsed.data.email);
    return { error: authErrorMessage(error) };
  }
  return { ok: true };
}

/**
 * Starts "Continue with Google / Microsoft": returns the provider's page to
 * send the browser to. It comes back through /login/done, which moves this
 * browser's votes to the account, or to /login with ?error= when it failed.
 */
export async function startSocialSignIn(provider: unknown, next: unknown): Promise<{ url: string } | { error: string }> {
  if (!enabledSocialProviders().includes(provider as SocialProviderId)) return { error: "That sign-in isn't available." };
  const id = provider as SocialProviderId;
  const done = `/login/done?next=${encodeURIComponent(safeReturnPath(next) ?? "/my-polls")}`;
  try {
    const { url } = await getAuth().api.signInSocial({
      body: { provider: id, callbackURL: done, newUserCallbackURL: done, errorCallbackURL: `/login?via=${id}`, disableRedirect: true },
      headers: await headers(),
    });
    if (!url) return { error: "Something went wrong. Please try again." };
    return { url };
  } catch (error) {
    return { error: authErrorMessage(error) };
  }
}

export async function signOut(): Promise<void> {
  await getAuth().api.signOut({ headers: await headers() });
}

const emailSchema = credentialsSchema.shape.email;
const resetSchema = z.object({ token: z.string().min(1), password: credentialsSchema.shape.password });

/** Emails a link to set a new password. Answers the same for unknown addresses. */
export async function requestPasswordReset(email: unknown): Promise<AuthResult> {
  const parsed = emailSchema.safeParse(email);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Enter a valid email address" };
  const ip = await getClientIp();
  if (!(await checkAuthRateLimit(ip)).success || !(await checkAuthEmailRateLimit("reset", parsed.data)).success) {
    return { error: TOO_MANY };
  }
  try {
    await getAuth().api.requestPasswordReset({
      body: { email: parsed.data, redirectTo: "/reset-password" },
      headers: await headers(),
    });
  } catch (error) {
    return { error: authErrorMessage(error) };
  }
  return { ok: true, message: "If there's an account for that address, we've sent it a link to set a new password." };
}

/** Sets a new password from the emailed link; signs out every other session. */
export async function resetPassword(input: unknown): Promise<AuthResult> {
  const parsed = resetSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check your details." };
  if (!(await checkAuthRateLimit(await getClientIp())).success) return { error: TOO_MANY };
  try {
    await getAuth().api.resetPassword({
      body: { token: parsed.data.token, newPassword: parsed.data.password },
      headers: await headers(),
    });
  } catch (error) {
    if (isAPIError(error) && error.body?.code === "INVALID_TOKEN") {
      return { error: "That link has expired or was already used. Ask for a new one below." };
    }
    return { error: authErrorMessage(error) };
  }
  return { ok: true };
}

// Where the confirmation link lands. Signed in by then, so /login moves on to
// "My polls"; a bad or expired link arrives with ?error= and shows a notice.
const CONFIRMED_URL = "/login?confirmed=1";

// Signing in, signing up and resets go through Better Auth's API directly,
// which skips its own rate limit, so these actions keep their own.
const TOO_MANY = "Too many tries. Wait a few minutes and try again.";

function authErrorMessage(error: unknown): string {
  const code = isAPIError(error) ? error.body?.code : undefined;
  switch (code) {
    case "EMAIL_NOT_VERIFIED":
      return "Confirm your email first. We've sent you a new link.";
    case "INVALID_EMAIL_OR_PASSWORD":
      return "That email and password don't match.";
    case "INVALID_EMAIL":
      return "Enter a valid email address";
    case "PASSWORD_TOO_SHORT":
      return "Use at least 8 characters";
    default:
      console.error("[auth]", error);
      return "Something went wrong. Please try again.";
  }
}
