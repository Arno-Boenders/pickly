"use client";

import { useState, useTransition } from "react";
import { useDict, useTranslateError } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/format";
import { CircleCheck, Loader2 } from "lucide-react";
import { sendContactMessage } from "@/app/actions/contact";
import { Turnstile, TURNSTILE_SITE_KEY } from "@/components/turnstile";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function ContactForm() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [token, setToken] = useState<string | null>(null);
  // A token is single-use, so a failed send needs a fresh check.
  const [turnstileKey, setTurnstileKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [isPending, startTransition] = useTransition();
  const d = useDict().contact;
  const translateError = useTranslateError();

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await sendContactMessage({ email, message, website, turnstileToken: token ?? undefined });
      if (result.ok) {
        setSent(true);
        return;
      }
      setError(translateError(result.error));
      setToken(null);
      setTurnstileKey((k) => k + 1);
    });
  }

  if (sent) {
    return (
      <div role="status" className="flex items-start gap-3 rounded-xl border border-border bg-surface p-5">
        <CircleCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
        <p>{fmt(d.sent, { email })}</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <Label htmlFor="contact-email">{d.yourEmail}</Label>
        <Input
          id="contact-email"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          maxLength={254}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="contact-message">{d.message}</Label>
        <Textarea
          id="contact-message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          required
          minLength={10}
          maxLength={2000}
          className="min-h-36"
        />
      </div>
      {/* Honeypot: hidden from people and screen readers, filled in by bots. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="contact-website">Website</label>
        <input
          id="contact-website"
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(e) => setWebsite(e.target.value)}
        />
      </div>
      <Turnstile key={turnstileKey} onToken={setToken} />
      {error && (
        <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
          {error}
        </p>
      )}
      <Button type="submit" disabled={isPending || (Boolean(TURNSTILE_SITE_KEY) && !token)} className="self-start">
        {isPending ? <Loader2 className="animate-spin" aria-hidden /> : null}
        {d.send}
      </Button>
    </form>
  );
}
