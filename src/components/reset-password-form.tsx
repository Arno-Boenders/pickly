"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestPasswordReset, resetPassword } from "@/app/actions/auth";
import { useDict, useTranslateError } from "@/lib/i18n/client";

/** Without a token: ask for the email to send a link to. With one: the new password. */
export function ResetPasswordForm({ token }: { token: string | null }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const d = useDict().auth;
  const translateError = useTranslateError();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    startTransition(async () => {
      const result = token
        ? await resetPassword({ token, password: value })
        : await requestPasswordReset(value);
      if ("error" in result) {
        toast.error(translateError(result.error));
        return;
      }
      if (token) {
        router.push("/login?reset=done");
        return;
      }
      setNotice(result.message ? translateError(result.message) : null);
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="reset-value">{token ? d.newPassword : d.email}</Label>
        <Input
          id="reset-value"
          type={token ? "password" : "email"}
          autoComplete={token ? "new-password" : "email"}
          required
          minLength={token ? 8 : undefined}
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        {token && <p className="text-xs text-muted-foreground">{d.atLeast8}</p>}
      </div>
      {notice && <p className="text-sm text-muted-foreground">{notice}</p>}
      <Button type="submit" disabled={isPending} className="mt-1 w-full">
        {isPending && <Loader2 className="size-4 animate-spin" aria-hidden />}
        {token ? d.setNewPassword : d.emailMeLink}
      </Button>
    </form>
  );
}
