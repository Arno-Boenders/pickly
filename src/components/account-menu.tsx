"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { signOut } from "@/app/actions/auth";
import { refreshSession, useClientSession } from "@/lib/session-client";
import { useDict, useLocalePath } from "@/lib/i18n/client";

export function AccountMenu() {
  const router = useRouter();
  const session = useClientSession();
  const [isPending, startTransition] = useTransition();
  const d = useDict().nav;
  const href = useLocalePath();

  function handleSignOut() {
    startTransition(async () => {
      await signOut();
      await refreshSession();
      router.push(href("/"));
      router.refresh();
    });
  }

  return (
    <>
      <Button render={<Link href={href("/my-polls")} />} variant="ghost" size="sm" title={session.status === "in" ? session.email : undefined}>
        {d.myPolls}
      </Button>
      <Button variant="ghost" size="icon-sm" onClick={handleSignOut} disabled={isPending} aria-label={d.signOut}>
        <LogOut className="size-4" />
      </Button>
    </>
  );
}
