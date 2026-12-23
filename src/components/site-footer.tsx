import Link from "next/link";
import { FooterGuides } from "@/components/footer-guides";
import { LogoMark } from "@/components/logo";
import { ThemeSwitcher } from "@/components/theme-toggle";
import { LanguageSwitcher } from "@/components/language-switcher";
import { localePath } from "@/lib/i18n/config";
import { SHOW_PRO } from "@/lib/show-pro";
import { getDictionary, getLocale } from "@/lib/i18n/server";

export async function SiteFooter() {
  const locale = await getLocale();
  const d = await getDictionary(locale);
  const href = (path: string) => localePath(locale, path);
  return (
    <footer className="border-t border-border">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-4 px-4 py-6 text-sm text-muted-foreground sm:px-6">
        <nav className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:gap-x-5">
          {/* The header has the logo too; on a phone it would push Contact onto its own line. */}
          <Link href={href("/")} aria-label={d.nav.home} className="hover:text-foreground max-sm:hidden">
            <LogoMark className="size-5" />
          </Link>
          <Link href={href("/templates")} className="hover:text-foreground">{d.nav.templates}</Link>
          {SHOW_PRO && <Link href={href("/pricing")} className="hover:text-foreground">{d.nav.pricing}</Link>}
          <Link href={href("/privacy")} className="hover:text-foreground">{d.footer.privacy}</Link>
          <Link href={href("/terms")} className="hover:text-foreground">{d.footer.terms}</Link>
          <Link href={href("/contact")} className="hover:text-foreground">{d.footer.contact}</Link>
          <Link href={href("/forget-email")} className="hover:text-foreground">{d.footer.removeEmail}</Link>
        </nav>
        <div className="flex flex-wrap items-center gap-3">
          <LanguageSwitcher />
          <ThemeSwitcher />
        </div>
      </div>
      <FooterGuides />
    </footer>
  );
}
