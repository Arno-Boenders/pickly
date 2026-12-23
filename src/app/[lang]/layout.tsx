import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Funnel_Display, Funnel_Sans } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { RevealOnScroll } from "@/components/reveal-on-scroll";
import { Analytics } from "@/components/analytics";
import { AUTH_INIT_SCRIPT, REVEAL_INIT_SCRIPT, THEME_COLORS, THEME_INIT_SCRIPT } from "@/lib/theme-init";
import { canonicalOrigin, isPreview } from "@/lib/site-url";
import { I18nProvider } from "@/lib/i18n/client";
import { notFound } from "next/navigation";
import { lang } from "next/root-params";
import { INTL_LOCALES, isLocale, LOCALES, type Locale } from "@/lib/i18n/config";
import { getDictionary, getLocale } from "@/lib/i18n/server";
import "../globals.css";

const sans = Funnel_Sans({
  variable: "--font-funnel-sans",
  subsets: ["latin"],
});

const display = Funnel_Display({
  variable: "--font-funnel-display",
  subsets: ["latin"],
});

/** The phone's browser bar matches the page (a pinned theme updates it, see
 * src/lib/theme.ts). */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLORS.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLORS.dark },
  ],
};

/** Only these languages: any other first segment is a 404 (the rewrites in
 * next.config.ts send unprefixed URLs to /en, /nl or /fr). */
export const dynamicParams = false;
export function generateStaticParams(): { lang: Locale }[] {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const d = await getDictionary(locale);
  return {
    metadataBase: new URL(canonicalOrigin()),
    title: {
      default: "Pickly",
      template: "Pickly · %s",
    },
    description: d.meta.description,
    // No title or description here: Next fills them in from each page's own,
    // and the image comes from the nearest opengraph-image file.
    openGraph: { siteName: "Pickly", type: "website", locale: INTL_LOCALES[locale].replace("-", "_") },
    twitter: { card: "summary_large_image" },
    ...(isPreview && { robots: { index: false, follow: false } }),
  };
}

export default async function RootLayout({ children }: LayoutProps<"/[lang]">) {
  // OpenNext renders dynamic pages for any first segment despite dynamicParams;
  // an unknown "language" (/xx/pricing) is a 404, not an English copy.
  if (!isLocale(await lang())) notFound();
  const locale = await getLocale();
  const dict = await getDictionary(locale);
  return (
    // suppressHydrationWarning: the init script may set data-theme,
    // data-auth and data-js before React hydrates.
    <html
      lang={locale}
      data-scroll-behavior="smooth"
      className={`${sans.variable} ${display.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT + AUTH_INIT_SCRIPT + REVEAL_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col bg-background text-foreground">
        <I18nProvider locale={locale} dict={dict}>
          <SiteHeader />
          <div className="flex flex-1 flex-col">{children}</div>
          <SiteFooter />
          <Toaster />
        </I18nProvider>
        <RevealOnScroll />
        {/* Suspense: it reads the search params, which would otherwise make
            every page render on the client. */}
        <Suspense>
          <Analytics />
        </Suspense>
      </body>
    </html>
  );
}
