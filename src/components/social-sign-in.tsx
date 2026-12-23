"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { startSocialSignIn } from "@/app/actions/auth";
import { SOCIAL_PROVIDERS, type SocialProviderId } from "@/lib/social-providers";
import { useDict, useTranslateError } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/format";

/** "Continue with Google / Microsoft", for the providers set up here. */
export function SocialSignIn({ providers, next }: { providers: SocialProviderId[]; next?: string }) {
  const [pending, setPending] = useState<SocialProviderId | null>(null);
  const d = useDict().auth;
  const translateError = useTranslateError();
  if (providers.length === 0) return null;

  async function start(id: SocialProviderId) {
    setPending(id);
    const result = await startSocialSignIn(id, next);
    if ("error" in result) {
      toast.error(translateError(result.error));
      setPending(null);
      return;
    }
    // Stays pending: the browser is on its way to the provider.
    window.location.assign(result.url);
  }

  return (
    <div className="mb-6 flex flex-col gap-2">
      {SOCIAL_PROVIDERS.filter((p) => providers.includes(p.id)).map((p) => (
        <Button
          key={p.id}
          type="button"
          variant="outline"
          className="w-full"
          disabled={pending !== null}
          onClick={() => start(p.id)}
          data-track={`Continue with ${p.name}`}
        >
          {pending === p.id ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ProviderLogo id={p.id} />}
          {fmt(d.continueWith, { name: p.name })}
        </Button>
      ))}
      <div className="mt-4 flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        {d.orWithEmail}
        <span className="h-px flex-1 bg-border" />
      </div>
    </div>
  );
}

/** The providers' own marks, as their sign-in guidelines ask for. */
function ProviderLogo({ id }: { id: SocialProviderId }) {
  if (id === "google") {
    return (
      <svg viewBox="0 0 48 48" className="size-4" aria-hidden>
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 21 21" className="size-4" aria-hidden>
      <path fill="#F25022" d="M1 1h9v9H1z" />
      <path fill="#7FBA00" d="M11 1h9v9h-9z" />
      <path fill="#00A4EF" d="M1 11h9v9H1z" />
      <path fill="#FFB900" d="M11 11h9v9h-9z" />
    </svg>
  );
}
