import type { Locale } from "../config";
import { en, type Dictionary } from "./en";
import { fr } from "./fr";
import { nl } from "./nl";

/** Every dictionary, loaded up front: for server code that runs outside a
 * page (emails, the share image), where getDictionary's root param isn't set. */
export const DICTIONARIES: Record<Locale, Dictionary> = { en, nl, fr };
