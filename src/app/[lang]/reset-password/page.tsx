import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/reset-password-form";
import { getDictionary } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDictionary()).auth.resetTitle, robots: { index: false } };
}

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { token, error } = await searchParams;
  // The emailed link lands here with ?token=, or ?error= when it's no good.
  const validToken = typeof token === "string" && !error ? token : null;
  const d = (await getDictionary()).auth;
  return (
    <main className="stagger mx-auto flex w-full max-w-sm flex-1 flex-col px-4 pt-12 pb-20 sm:pt-20">
      <div className="mb-8">
        <h1 className="text-3xl leading-tight font-bold tracking-[-0.025em]">
          {validToken ? d.chooseNew : d.resetYours}
        </h1>
        <p className="mt-2 text-muted-foreground">
          {validToken
            ? d.signsOutElsewhere
            : d.resetIntro}
        </p>
      </div>
      {error && (
        <p className="mb-4 rounded-lg bg-destructive/10 p-3.5 text-sm text-destructive">
          {d.linkExpired}
        </p>
      )}
      <ResetPasswordForm token={validToken} />
    </main>
  );
}
