import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AccountMenu } from "@/components/account-menu";
import { MobileMenu } from "@/components/mobile-menu";
import { Wordmark } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { localePath } from "@/lib/i18n/config";
import { SHOW_PRO } from "@/lib/show-pro";
import { getDictionary, getLocale } from "@/lib/i18n/server";

/**
 * Doesn't read the session, so pages using it can be prerendered. Both the
 * signed-in and signed-out links are in the HTML; CSS shows one from
 * <html data-auth>, which the browser fills in (src/lib/session-client.ts).
 */
export async function SiteHeader() {
  const locale = await getLocale();
  const d = (await getDictionary(locale)).nav;
  const href = (path: string) => localePath(locale, path);
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/90 backdrop-blur-md">
      <div className="relative mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
        <Link href={href("/")} aria-label={d.home} className="rounded-md">
          <Wordmark />
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label={d.main}>
          <Button render={<Link href={href("/templates")} />} variant="ghost" size="sm">
            {d.templates}
          </Button>
          {SHOW_PRO && (
            <Button render={<Link href={href("/pricing")} />} variant="ghost" size="sm">
              {d.pricing}
            </Button>
          )}
          <span className="hidden signed-in:contents">
            <AccountMenu />
          </span>
          <span className="contents signed-in:hidden">
            <Button render={<Link href={href("/login")} />} variant="ghost" size="sm">
              {d.signIn}
            </Button>
          </span>
          <Button render={<Link href={href("/create")} />} size="sm" className="ml-1">
            {d.newPoll}
          </Button>
          <span className="mx-2 h-5 w-px bg-border" aria-hidden />
          <ThemeToggle />
        </nav>

        <div className="flex items-center gap-1 md:hidden">
          <Button render={<Link href={href("/create")} />} size="sm">
            {d.newPoll}
          </Button>
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}
