/**
 * Pro and payments are on hold: Pickly is free for everyone. While this is
 * false, the pricing page is a 404 and nothing links to it, and the pages
 * don't mention Pro. Everything stays in the code: set it to true to bring
 * it all back (pricing page, nav links, sitemap entry, My polls line, the
 * terms' "Free and Pro" section, and the withPro() FAQ lines of the landing
 * pages).
 *
 * The admin Free/Pro switches (/stats) still work: a feature switched to
 * Pro-only shows its Pro badge either way.
 */
export const SHOW_PRO = false;

/** A sentence followed by its Pro sentence, which only shows with SHOW_PRO. */
export function withPro(text: string, proSentence: string): string {
  return SHOW_PRO ? `${text} ${proSentence}` : text;
}
