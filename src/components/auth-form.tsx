"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { signIn, signUp } from "@/app/actions/auth";
import { refreshSession } from "@/lib/session-client";
import { useDict, useLocalePath, useTranslateError } from "@/lib/i18n/client";

export function AuthForm({
  initialMode = "signin",
  next = "/my-polls",
}: {
  initialMode?: "signin" | "signup";
  /** Where to go once signed in. */
  next?: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<string>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const d = useDict().auth;
  const translateError = useTranslateError();
  const href = useLocalePath();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setNotice(null);
    startTransition(async () => {
      const result = mode === "signup" ? await signUp({ email, password }) : await signIn({ email, password });
      if ("error" in result) {
        toast.error(translateError(result.error));
        return;
      }
      if (result.message) {
        setNotice(translateError(result.message));
        return;
      }
      await refreshSession();
      router.push(next);
      router.refresh();
    });
  }

  return (
    <Tabs value={mode} onValueChange={(v) => { setMode(v); setNotice(null); }}>
      <TabsList className="mb-2 w-full">
        <TabsTrigger value="signin">{d.signIn}</TabsTrigger>
        <TabsTrigger value="signup">{d.createAccount}</TabsTrigger>
      </TabsList>

      {["signin", "signup"].map((value) => (
        <TabsContent key={value} value={value}>
          <form onSubmit={submit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${value}-email`}>{d.email}</Label>
              <Input
                id={`${value}-email`}
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor={`${value}-password`}>{d.password}</Label>
              <Input
                id={`${value}-password`}
                type="password"
                autoComplete={value === "signup" ? "new-password" : "current-password"}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              {value === "signup" ? (
                <p className="text-xs text-muted-foreground">{d.atLeast8}</p>
              ) : (
                <Link href={href("/reset-password")} className="text-xs text-muted-foreground underline-offset-4 hover:underline">
                  {d.forgot}
                </Link>
              )}
            </div>
            {notice && <p className="text-sm text-muted-foreground">{notice}</p>}
            <Button type="submit" disabled={isPending} className="mt-1 w-full">
              {isPending && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {value === "signup" ? d.createAccount : d.signIn}
            </Button>
            {value === "signup" && (
              <p className="text-center text-xs text-muted-foreground">
                {d.privacyBefore}
                <Link href={href("/privacy")} className="underline underline-offset-4 hover:text-foreground">
                  {d.privacyLink}
                </Link>
                {d.privacyAfter}
              </p>
            )}
          </form>
        </TabsContent>
      ))}
    </Tabs>
  );
}
