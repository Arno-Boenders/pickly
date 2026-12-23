"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeSwitcher } from "@/components/theme-toggle";
import { signOut } from "@/app/actions/auth";
import { refreshSession, useClientSession } from "@/lib/session-client";
import { LanguageSwitcher } from "@/components/language-switcher";
import { SHOW_PRO } from "@/lib/show-pro";
import { useDict, useLocalePath } from "@/lib/i18n/client";

const LINK =
  "flex h-12 items-center rounded-md px-3 text-base font-medium text-foreground transition-colors hover:bg-muted";

export function MobileMenu() {
  const signedIn = useClientSession().status === "in";
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const d = useDict().nav;
  const href = useLocalePath();

  // Escape or a tap outside closes it.
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    function onPointer(e: PointerEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  function handleSignOut() {
    startTransition(async () => {
      await signOut();
      await refreshSession();
      setOpen(false);
      router.push(href("/"));
      router.refresh();
    });
  }

  const close = () => setOpen(false);

  return (
    <div ref={rootRef}>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? d.closeMenu : d.openMenu}
        onClick={() => setOpen((o) => !o)}
      >
        {open ? <X className="size-5" /> : <Menu className="size-5" />}
      </Button>

      <div
        id={panelId}
        hidden={!open}
        className="absolute inset-x-0 top-full border-b border-border bg-background px-4 pt-2 pb-4 shadow-[var(--shadow-float)]"
      >
        <nav className="flex flex-col" aria-label={d.main}>
          <Link href={href("/templates")} className={LINK} onClick={close}>
            {d.templates}
          </Link>
          {SHOW_PRO && (
            <Link href={href("/pricing")} className={LINK} onClick={close}>
              {d.pricing}
            </Link>
          )}
          {signedIn ? (
            <>
              <Link href={href("/my-polls")} className={LINK} onClick={close}>
                {d.myPolls}
              </Link>
              <button type="button" className={`${LINK} gap-2`} onClick={handleSignOut} disabled={isPending}>
                <LogOut className="size-4 text-muted-foreground" aria-hidden /> {d.signOut}
              </button>
            </>
          ) : (
            <Link href={href("/login")} className={LINK} onClick={close}>
              {d.signIn}
            </Link>
          )}
        </nav>
        <div className="mt-2 flex items-center justify-between border-t border-border px-3 pt-4 text-sm text-muted-foreground">
          {d.theme}
          <ThemeSwitcher />
        </div>
        <div className="flex items-center justify-between px-3 pt-4 text-sm text-muted-foreground">
          {d.language}
          <LanguageSwitcher />
        </div>
      </div>
    </div>
  );
}
