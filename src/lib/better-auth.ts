import "server-only";
import { localeFromRequest } from "@/lib/i18n/request";
import { cache } from "react";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { getDb } from "@/db";
import * as schema from "@/db/schema";
import { resetEmail, verificationEmail } from "@/lib/account-emails";
import { sendEmail } from "@/lib/email";
import { linkBrowserToAccount } from "@/lib/identity";
import { noteSignInResult } from "@/lib/ratelimit";
import { keepOnlyProvenSignIns } from "@/lib/signup-proof";
import { canonicalOrigin, isPreview } from "@/lib/site-url";
import { socialCredentials } from "@/lib/social-providers";

/**
 * Accounts: email + password, confirmed by email before
 * the first sign-in, or Google / Microsoft when their keys are set. Sessions live in the `sessions` table behind an httpOnly
 * cookie. Built per request because the database is (see getDb).
 */
export const getAuth = cache(() =>
  betterAuth({
    secret: process.env.BETTER_AUTH_SECRET,
    // A preview answers on its own workers.dev URL, one per branch.
    baseURL: isPreview
      ? { allowedHosts: [`*-pickly.${process.env.WORKERS_DEV_SUBDOMAIN ?? "*"}.workers.dev`], protocol: "https" }
      : canonicalOrigin(),
    database: drizzleAdapter(getDb(), { provider: "pg", schema, usePlural: true }),
    advanced: {
      database: { generateId: "uuid" },
      // Cloudflare puts the visitor's address here. Without it Better Auth's
      // rate limiting can't tell visitors apart and shares one bucket.
      ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] },
    },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      minPasswordLength: 8,
      maxPasswordLength: 72,
      // Also how accounts moved from Supabase (no password) get one.
      async sendResetPassword({ user, url }, request) {
        await sendEmail({ to: user.email, ...resetEmail(url, localeFromRequest(request)) });
      },
      revokeSessionsOnPasswordReset: true,
      // A new password clears the account's failed sign-ins, so a reset is
      // always the way back in after someone else filled that count.
      async onPasswordReset({ user }) {
        await noteSignInResult(user.email, true);
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      // An unconfirmed account that tries to sign in gets a fresh link.
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      async sendVerificationEmail({ user, url }, request) {
        await sendEmail({ to: user.email, ...verificationEmail(url, localeFromRequest(request)) });
      },
      // A password or Microsoft login added by someone else before the owner
      // confirmed the address doesn't survive the confirmation.
      async beforeEmailVerification(user, request) {
        const session = request ? await getAuth().api.getSession({ headers: request.headers }) : null;
        await keepOnlyProvenSignIns(user, request, session?.user.id ?? null);
      },
      // Votes this browser cast before signing up move to the account.
      async afterEmailVerification(user) {
        await linkBrowserToAccount(user.id);
      },
    },
    socialProviders: socialProviders(),
    account: {
      // Pickly only needs who signed in, never the provider's APIs, but
      // Better Auth keeps the tokens; at least don't keep them readable.
      encryptOAuthTokens: true,
      // Signing in with Google to an existing account links the two when both
      // sides confirmed the address; Better Auth's default, spelled out.
      accountLinking: { enabled: true, allowDifferentEmails: false },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      // Extended at most once a day, on requests that can set cookies.
      updateAge: 60 * 60 * 24,
    },
    // Must stay last: lets server actions set the session cookie.
    plugins: [nextCookies()],
  }),
);

function socialProviders() {
  const google = socialCredentials("google");
  const microsoft = socialCredentials("microsoft");
  return {
    ...(google && { google: { ...google, prompt: "select_account" as const } }),
    // "common" takes personal and work or school accounts alike. Any
    // organisation's admin sets its users' email addresses there, so the
    // address proves nothing: never treat it as verified, which also means a
    // Microsoft login never joins an existing account by email ("nOAuth").
    ...(microsoft && {
      microsoft: {
        ...microsoft,
        tenantId: "common",
        prompt: "select_account" as const,
        disableProfilePhoto: true,
        mapProfileToUser: () => ({ emailVerified: false }),
      },
    }),
  };
}
