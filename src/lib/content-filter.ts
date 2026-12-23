import {
  DataSet,
  RegExpMatcher,
  englishDataset,
  englishRecommendedTransformers,
  pattern,
} from "obscenity";

/**
 * Light moderation: slurs only, not swearing — "f***ing karaoke?" is a fine
 * poll among friends. Runs in the shared Zod schemas, so the create form and
 * the server action reject the same text.
 *
 * From obscenity's English list we keep only the racist, homophobic and
 * transphobic slurs. Left out on purpose because they clash with ordinary
 * words in poll text: "abo" (Dutch subscription), "negro" (Spanish place and
 * café names), "retard" (French "late"), "dyke" (place names), and obscenity's
 * own "fag" prefix pattern (Italian "fagioli", Dutch "fagot").
 */
const ENGLISH_SLURS = new Set<string>([
  "abeed",
  "africoon",
  "arabush",
  "boonga",
  "chingchong",
  "chink",
  "kike",
  "nigger",
  "tranny",
]);

/**
 * Patterns are matched after obscenity collapses repeated letters to one
 * (except b, e, o, l, s, g, which may stay doubled), so they're written in
 * that collapsed form: "nikker" → `niker`, "kutmarokkaan" → `kutmarokan`.
 * `|` anchors a word boundary.
 */
const EXTRA_PATTERNS = [
  // English: "fag" as a whole word only, plus the long form. This also
  // blocks the British "fags" (cigarettes); easy to reword, worth the trade.
  pattern`|fag|`,
  pattern`|fags|`,
  pattern`faggot`,
  // Dutch. Bare "neger" needs boundaries, or it would match "negeren".
  pattern`|neger|`,
  pattern`|negers|`,
  pattern`bosneger`,
  pattern`kankerneger`,
  // Left boundary only, so "knikker" (marble) still passes.
  pattern`|niker`,
  pattern`roetmop`,
  pattern`zwartjoekel`,
  pattern`spleetoog`,
  pattern`spleetogen`,
  pattern`poepchinees`,
  pattern`kutmarokan`,
  pattern`kankerjood`,
  pattern`kankerjoden`,
  pattern`geiteneuker`,
  // Whole word, so "flikkeren" (to flicker) passes.
  pattern`|fliker|`,
  pattern`|flikers|`,
];

let matcher: RegExpMatcher | null = null;

function getMatcher(): RegExpMatcher {
  if (!matcher) {
    const dataset = new DataSet<{ originalWord: string }>()
      .addAll(englishDataset)
      .removePhrasesIf((phrase) => !ENGLISH_SLURS.has(phrase.metadata?.originalWord ?? ""));
    for (const p of EXTRA_PATTERNS) {
      dataset.addPhrase((phrase) => phrase.addPattern(p));
    }
    matcher = new RegExpMatcher({ ...dataset.build(), ...englishRecommendedTransformers });
  }
  return matcher;
}

/** "n i g g e r" → "nigger": joins runs of single letters split by spaces or dots. */
function joinSpacedLetters(text: string): string {
  return text.replace(/\b(\p{L})[\s.]+(?=\p{L}\b)/gu, "$1");
}

export function containsSlur(text: string): boolean {
  const m = getMatcher();
  if (m.hasMatch(text)) return true;
  const joined = joinSpacedLetters(text);
  return joined !== text && m.hasMatch(joined);
}
