import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FREE_POLL_LIMIT, FREE_TEMPLATE_LIMIT, MAX_INVITES_PER_POLL } from "@/lib/limits";
import { getProOnly } from "@/lib/plan-features";
import { notFound } from "next/navigation";
import { GATED_FEATURE_KEYS, type ProOnly } from "@/lib/pro-features";
import { SHOW_PRO } from "@/lib/show-pro";
import { localePath } from "@/lib/i18n/config";
import { fmt } from "@/lib/i18n/format";
import { getLocale, localeAlternates } from "@/lib/i18n/server";

const TEXT = {
  en: {
    title: "Pricing",
    description:
      "Pickly is free for everyday polls, with or without an account. Pro lifts the caps on polls, voters and templates.",
    heading: "Free for most groups",
    intro: "Pro is for bigger groups and people who run a lot of polls.",
    free: "Free",
    styles: "Every voting style: ranked, score, swipe, pick several, who can make it",
    kinds: "Places from a map, dates, times and pictures as options",
    voters: "Up to 20 voters per poll",
    resultsEmail: "Results by email when voting closes",
    noLimit: "No limit on open polls or voters",
    invite: "Invite up to {max} people per poll by email",
    templates: "Unlimited poll templates",
    shareTemplates: "Share templates with anyone",
    branding: "Custom branding & colors",
    coming: "Coming",
    account:
      "A free account keeps your polls in one place, up to {polls} open at a time, lets you invite voters by email and saves {templates} templates.",
    startWithout: "Start without an account",
    createAccount: "Create a free account",
    notYet: "Not available yet",
    plus: "Everything in Free, plus:",
    soon: "Upgrading opens soon",
    gated: { passwords: "Password-protected polls", suggestions: "Let voters suggest options", scheduling: "Scheduled opening" },
  },
  nl: {
    title: "Prijzen",
    description:
      "Pickly is gratis voor alledaagse polls, met of zonder account. Pro heft de limieten op polls, stemmers en sjablonen op.",
    heading: "Gratis voor de meeste groepen",
    intro: "Pro is voor grotere groepen en mensen die veel polls houden.",
    free: "Gratis",
    styles: "Elke manier van stemmen: rangschikken, score, swipen, meerdere kiezen, wie kan er",
    kinds: "Plaatsen van een kaart, datums, tijden en afbeeldingen als opties",
    voters: "Tot 20 stemmers per poll",
    resultsEmail: "Resultaten per e-mail als het stemmen sluit",
    noLimit: "Geen limiet op open polls of stemmers",
    invite: "Tot {max} mensen per poll uitnodigen per e-mail",
    templates: "Onbeperkt sjablonen",
    shareTemplates: "Sjablonen delen met iedereen",
    branding: "Eigen huisstijl en kleuren",
    coming: "Binnenkort",
    account:
      "Met een gratis account staan je polls op één plek, tot {polls} tegelijk open, kun je stemmers per e-mail uitnodigen en bewaar je {templates} sjablonen.",
    startWithout: "Begin zonder account",
    createAccount: "Maak een gratis account",
    notYet: "Nog niet beschikbaar",
    plus: "Alles van Gratis, plus:",
    soon: "Upgraden kan binnenkort",
    gated: { passwords: "Polls met een wachtwoord", suggestions: "Stemmers laten voorstellen", scheduling: "Later openen" },
  },
  fr: {
    title: "Tarifs",
    description:
      "Pickly est gratuit pour les sondages du quotidien, avec ou sans compte. Pro lève les limites sur les sondages, les votants et les modèles.",
    heading: "Gratuit pour la plupart des groupes",
    intro: "Pro s\u2019adresse aux grands groupes et à ceux qui organisent beaucoup de sondages.",
    free: "Gratuit",
    styles: "Toutes les façons de voter\u202f: classement, note, swipe, choix multiple, qui est dispo",
    kinds: "Des lieux sur une carte, des dates, des heures et des images comme options",
    voters: "Jusqu\u2019à 20 votants par sondage",
    resultsEmail: "Les résultats par e-mail à la clôture du vote",
    noLimit: "Aucune limite de sondages ouverts ni de votants",
    invite: "Inviter jusqu\u2019à {max} personnes par sondage par e-mail",
    templates: "Modèles illimités",
    shareTemplates: "Partager des modèles avec n\u2019importe qui",
    branding: "Logo et couleurs personnalisés",
    coming: "Bientôt",
    account:
      "Un compte gratuit rassemble vos sondages, jusqu\u2019à {polls} ouverts à la fois, vous permet d\u2019inviter des votants par e-mail et enregistre {templates} modèles.",
    startWithout: "Commencer sans compte",
    createAccount: "Créer un compte gratuit",
    notYet: "Pas encore disponible",
    plus: "Tout ce qu\u2019offre Gratuit, plus\u202f:",
    soon: "L\u2019abonnement arrive bientôt",
    gated: { passwords: "Sondages protégés par mot de passe", suggestions: "Propositions des votants", scheduling: "Ouverture programmée" },
  },
};
type Text = (typeof TEXT)["en"];

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = TEXT[locale];
  return { title: t.title, description: t.description, alternates: localeAlternates(locale, "/pricing") };
}

// Reads the live free/Pro switches, so it can't be built ahead of time.
export const dynamic = "force-dynamic";

type Feature = { label: string; soon?: boolean };

/** Features the admin switches between Free and Pro (src/lib/pro-features.ts). */
const switchable = (t: Text, proOnly: ProOnly, pro: boolean): Feature[] =>
  GATED_FEATURE_KEYS.filter((key) => proOnly[key] === pro).map((key) => ({ label: t.gated[key] }));

/** What every poll gets, whether or not its creator has an account. */
const freeFeatures = (t: Text, proOnly: ProOnly): Feature[] => [
  { label: t.styles },
  { label: t.kinds },
  { label: t.voters },
  { label: t.resultsEmail },
  ...switchable(t, proOnly, false),
];

const proFeatures = (t: Text, proOnly: ProOnly): Feature[] => [
  { label: t.noLimit },
  { label: fmt(t.invite, { max: MAX_INVITES_PER_POLL }) },
  { label: t.templates },
  ...switchable(t, proOnly, true),
  { label: t.shareTemplates, soon: true },
  { label: t.branding, soon: true },
];

function FeatureList({ features, coming }: { features: Feature[]; coming: string }) {
  return (
    <ul className="flex flex-col gap-2.5 text-sm">
      {features.map((f) => (
        <li key={f.label} className="flex items-start gap-2.5">
          <Check className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={2.5} aria-hidden />
          <span>
            {f.label}
            {f.soon && (
              <Badge variant="secondary" className="ml-2 align-middle">
                {coming}
              </Badge>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

export default async function PricingPage() {
  // Pro is on hold (src/lib/show-pro.ts): no pricing page until it returns.
  if (!SHOW_PRO) notFound();
  const proOnly = await getProOnly();
  const locale = await getLocale();
  const t = TEXT[locale];
  const href = (path: string) => localePath(locale, path);
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-12 pb-20 sm:px-6 md:pt-20">
      <div className="stagger mb-12 max-w-xl">
        <h1 className="text-4xl leading-tight font-bold tracking-[-0.03em] md:text-5xl">
          {t.heading}
        </h1>
        <p className="mt-4 text-lg text-muted-foreground">
          {t.intro}
        </p>
      </div>

      <div className="stagger grid gap-5 md:grid-cols-2" style={{ "--stagger-start": "150ms" } as CSSProperties}>
        <section className="flex flex-col gap-6 rounded-2xl border border-border bg-surface p-6 shadow-[var(--shadow-raised)] sm:p-8">
          <h2 className="text-2xl font-bold">{t.free}</h2>
          <FeatureList features={freeFeatures(t, proOnly)} coming={t.coming} />
          <p className="text-sm text-muted-foreground">
            {fmt(t.account, { polls: FREE_POLL_LIMIT, templates: FREE_TEMPLATE_LIMIT })}
          </p>
          <div className="mt-auto grid gap-2 sm:grid-cols-2">
            <Button render={<Link href={href("/create")} />} variant="outline">
              {t.startWithout}
            </Button>
            <Button render={<Link href={href("/login?mode=signup")} />}>{t.createAccount}</Button>
          </div>
        </section>

        <section className="flex flex-col gap-6 rounded-2xl border-2 border-primary bg-surface p-6 shadow-[var(--shadow-float)] sm:p-8">
          <div>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-2xl font-bold">Pro</h2>
              <Badge variant="secondary">{t.notYet}</Badge>
            </div>
            <p className="mt-1 text-muted-foreground">{t.plus}</p>
          </div>
          <FeatureList features={proFeatures(t, proOnly)} coming={t.coming} />
          <Button disabled className="mt-auto">
            {t.soon}
          </Button>
        </section>
      </div>
    </main>
  );
}
