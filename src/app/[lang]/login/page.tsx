import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";
import { AuthForm } from "@/components/auth-form";
import { SocialSignIn } from "@/components/social-sign-in";
import { safeReturnPath } from "@/lib/sign-in";
import { SOCIAL_PROVIDERS, enabledSocialProviders } from "@/lib/social-providers";
import { getDictionary } from "@/lib/i18n/server";
import { fmt } from "@/lib/i18n/format";
import type { Dictionary } from "@/lib/i18n/dictionaries/en";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).auth.signIn, robots: { index: false } };
}

export default async function LoginPage({ searchParams }: PageProps<"/[lang]/login">) {
  const { error, mode, reset, reason, via, next: nextParam } = await searchParams;
  const next = safeReturnPath(nextParam);
  const d = (await getDictionary()).auth;
  if (await getUser()) redirect(next ?? "/my-polls");
  return (
    <main className="stagger mx-auto flex w-full max-w-sm flex-1 flex-col px-4 pt-12 pb-20 sm:pt-20">
      <div className="mb-8">
        <h1 className="text-3xl leading-tight font-bold tracking-[-0.025em]">{d.signIn}</h1>
        <p className="mt-2 text-muted-foreground">
          {d.intro}
        </p>
      </div>
      {(reason === "template" || reason === "invite") && (
        <p role="status" className="mb-4 rounded-lg bg-primary-wash p-3.5 text-sm">
          {reason === "invite" ? d.needAccountInvite : d.needAccountTemplate} {d.signInOrCreate}
        </p>
      )}
      {error && (
        <p className="mb-4 rounded-lg bg-destructive/10 p-3.5 text-sm text-destructive">
          {via ? socialErrorMessage(d, String(via), String(error)) : (
            d.confirmLinkFailed
          )}
        </p>
      )}
      {reset === "done" && (
        <p className="mb-4 rounded-lg bg-muted p-3.5 text-sm">
          {d.passwordChanged}
        </p>
      )}
      <SocialSignIn providers={enabledSocialProviders()} next={next ?? undefined} />
      <AuthForm initialMode={mode === "signup" ? "signup" : "signin"} next={next ?? undefined} />
    </main>
  );
}

/** Why "Continue with Google / Microsoft" came back without signing in. */
function socialErrorMessage(d: Dictionary["auth"], via: string, error: string): string {
  const name = SOCIAL_PROVIDERS.find((p) => p.id === via)?.name ?? d.thatAccount;
  if (error === "access_denied") return fmt(d.socialCancelled, { name });
  if (error.includes("not_linked") || error.includes("not linked")) {
    return via === "microsoft" ? d.socialExistsMicrosoft : fmt(d.socialExists, { name });
  }
  if (error === "email_not_found") return fmt(d.socialNoEmail, { name });
  return fmt(d.socialFailed, { name });
}
