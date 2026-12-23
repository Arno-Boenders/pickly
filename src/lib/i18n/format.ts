import { INTL_LOCALES, type Locale } from "./config";

type Values = Record<string, string | number>;

const pluralRules = new Map<Locale, Intl.PluralRules>();
function plural(locale: Locale, n: number): Intl.LDMLPluralRule {
  let rules = pluralRules.get(locale);
  if (!rules) pluralRules.set(locale, (rules = new Intl.PluralRules(INTL_LOCALES[locale])));
  return rules.select(n);
}

/**
 * Fills in a dictionary string. `{name}` is replaced by a value, and
 * `{count, plural, one {# vote} other {# votes}}` picks the form for the
 * number (`#` is the number itself; `=0 {…}` matches an exact number).
 * Strings stay plain data, so they can go from a server to a client
 * component.
 */
export function fmt(template: string, values: Values = {}, locale: Locale = "en"): string {
  let out = "";
  let i = 0;
  while (i < template.length) {
    const open = template.indexOf("{", i);
    if (open === -1) break;
    out += template.slice(i, open);
    const close = matchingBrace(template, open);
    const body = template.slice(open + 1, close);
    out += expand(body, values, locale);
    i = close + 1;
  }
  return out + template.slice(i);
}

function matchingBrace(s: string, open: number): number {
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    if (s[i] === "{") depth++;
    else if (s[i] === "}" && --depth === 0) return i;
  }
  throw new Error(`Unclosed { in "${s}"`);
}

function expand(body: string, values: Values, locale: Locale): string {
  const pluralMatch = /^\s*(\w+)\s*,\s*plural\s*,([\s\S]*)$/.exec(body);
  if (!pluralMatch) {
    const value = values[body.trim()];
    return value === undefined ? `{${body}}` : String(value);
  }
  const [, name, rest] = pluralMatch;
  const n = Number(values[name] ?? 0);
  const forms = new Map<string, string>();
  const formRe = /\s*(=\d+|\w+)\s*\{/g;
  let m: RegExpExecArray | null;
  while ((m = formRe.exec(rest))) {
    const start = m.index + m[0].length - 1;
    const end = matchingBrace(rest, start);
    forms.set(m[1], rest.slice(start + 1, end));
    formRe.lastIndex = end + 1;
  }
  const form = forms.get(`=${n}`) ?? forms.get(plural(locale, n)) ?? forms.get("other") ?? "";
  const number = new Intl.NumberFormat(INTL_LOCALES[locale]).format(n);
  return fmt(form.replaceAll("#", number), values, locale);
}

const UNITS = [
  ["week", 7 * 24 * 60],
  ["day", 24 * 60],
  ["hour", 60],
  ["minute", 1],
] as const;

/** "3 weeks", "2 dagen", "90 minutes": the largest unit that divides evenly. */
export function formatDuration(minutes: number, locale: Locale = "en"): string {
  const [unit, size] = UNITS.find(([, size]) => minutes % size === 0) ?? UNITS[3];
  return new Intl.NumberFormat(INTL_LOCALES[locale], { style: "unit", unit, unitDisplay: "long" }).format(minutes / size);
}
