import type { Metadata } from "next";
import { RunoffExample } from "@/components/landing/runoff-example";
import { UseCasePage, type UseCaseContent } from "@/components/landing/use-case-page";
import type { Locale } from "@/lib/i18n/config";
import { getLocale, localeAlternates } from "@/lib/i18n/server";
import { withPro } from "@/lib/show-pro";

type Page = { metaTitle: string; description: string; content: UseCaseContent };

const PAGES: Record<Locale, Page> = {
  en: {
    metaTitle: "Free ranked choice poll, no sign-up · Pickly",
    description:
      "Make a ranked choice poll in a minute. Voters drag the options into order, and Pickly runs an instant runoff to find the winner most of the group backs. Free, no accounts.",
    content: {
      starter: "ranked",
      path: "/ranked-choice-poll",
      title: "Make a ranked choice poll in a minute",
      intro:
        "Add the options, share one link, and let everyone drag them into their order. Pickly runs an instant runoff, so the winner is the option most of the group backs, not just the one with the loudest fans.",
      cta: "Start a ranked poll",
      visual: <RunoffExample />,
      steps: [
        {
          title: "Add the options",
          body: "Anything from team names to holiday spots: text, dates, times or places from the map. Between 2 and 20 options.",
        },
        {
          title: "Share one link",
          body: "Voters open it on any device and drag the options into order. No app, no account, a few seconds each.",
        },
        {
          title: "Watch the rounds",
          body: "Results update live and show each round of the count, so everyone can see why the winner won.",
        },
      ],
      sections: [
        {
          heading: "What is ranked choice voting?",
          body: (
            <>
              <p>
                Instead of picking one option, each voter puts the options in order of preference. That extra
                information is what makes the result fairer.
              </p>
              <p>
                Pickly counts the ballots as an instant runoff. If one option is the first choice of more than half the
                voters, it wins. If not, the option with the fewest first choices is knocked out, and its voters&apos;
                ballots move to their next choice. That repeats until one option has a majority.
              </p>
            </>
          ),
        },
        {
          heading: "Why it beats a simple vote",
          body: (
            <>
              <p>
                With a simple vote, two similar options split their supporters and a third option wins with less than
                half the group behind it. In the example above, Lupo Pizza has the most first choices, but five of the
                nine voters prefer Thai Corner.
              </p>
              <p>
                Ranking also takes the tactics out. You can put your real favourite first without worrying about wasting
                your vote, because if it drops out your ballot still counts for your next choice.
              </p>
            </>
          ),
        },
      ],
      faq: [
        {
          q: "Is ranked choice the same as instant runoff?",
          a: "Ranked choice describes the ballot: voters rank the options. Instant runoff is the most common way to count those ballots, and it's the one Pickly uses.",
        },
        {
          q: "Do voters have to rank every option?",
          a: "Every option gets a place in the order, but voters only need to care about the top few. Dragging the favourites up is enough.",
        },
        {
          q: "What if two options tie?",
          a: "When options tie for the fewest votes in a round, they drop out together. The results page shows every round, so you can see exactly how the winner got there.",
        },
        {
          q: "Is it free?",
          a: withPro("Yes, for up to 20 voters per poll, and without an account.", "Pro adds unlimited voters and a few other extras."),
        },
      ],
    },
  },
  nl: {
    metaTitle: "Gratis poll met rangschikking, zonder account · Pickly",
    description:
      "Maak in een minuut een poll met rangschikking. Stemmers slepen de opties in volgorde, en Pickly houdt een instant runoff om de winnaar te vinden die de meesten steunen. Gratis, zonder accounts.",
    content: {
      starter: "ranked",
      path: "/ranked-choice-poll",
      title: "Maak in een minuut een poll met rangschikking",
      intro:
        "Zet de opties erin, deel één link, en laat iedereen ze in zijn volgorde slepen. Pickly houdt een instant runoff, zodat de winnaar de optie is die het grootste deel van de groep steunt, niet alleen die met de luidste fans.",
      cta: "Begin een poll met rangschikking",
      visual: <RunoffExample />,
      steps: [
        {
          title: "Zet de opties erin",
          body: "Van teamnamen tot vakantiebestemmingen: tekst, datums, tijden of plaatsen van de kaart. Tussen 2 en 20 opties.",
        },
        {
          title: "Deel één link",
          body: "Stemmers openen hem op elk toestel en slepen de opties in volgorde. Geen app, geen account, een paar seconden per persoon.",
        },
        {
          title: "Volg de rondes",
          body: "De resultaten veranderen live en tonen elke telronde, zodat iedereen ziet waarom de winnaar won.",
        },
      ],
      sections: [
        {
          heading: "Wat is stemmen met rangschikking?",
          body: (
            <>
              <p>
                In plaats van één optie te kiezen, zet elke stemmer de opties in volgorde van voorkeur. Die extra
                informatie maakt de uitslag eerlijker.
              </p>
              <p>
                Pickly telt de stemmen als een instant runoff. Is één optie de eerste keuze van meer dan de helft van de
                stemmers, dan wint ze. Zo niet, dan valt de optie met de minste eerste keuzes af, en gaan de stemmen van
                haar stemmers naar hun volgende keuze. Dat herhaalt zich tot één optie een meerderheid heeft.
              </p>
            </>
          ),
        },
        {
          heading: "Waarom het beter werkt dan gewoon stemmen",
          body: (
            <>
              <p>
                Bij een gewone stemming verdelen twee gelijkaardige opties hun aanhangers, en wint een derde optie met
                minder dan de halve groep achter zich. In het voorbeeld hierboven heeft Lupo Pizza de meeste eerste
                keuzes, maar vijf van de negen stemmers verkiezen Thai Corner.
              </p>
              <p>
                Rangschikken haalt ook het tactische stemmen weg. Je kunt je echte favoriet bovenaan zetten zonder je
                zorgen te maken over een verloren stem: valt die af, dan telt je stem nog voor je volgende keuze.
              </p>
            </>
          ),
        },
      ],
      faq: [
        {
          q: "Is stemmen met rangschikking hetzelfde als instant runoff?",
          a: "Rangschikken zegt iets over het stembiljet: stemmers zetten de opties in volgorde. Instant runoff is de meest gebruikte manier om die stemmen te tellen, en die gebruikt Pickly.",
        },
        {
          q: "Moeten stemmers elke optie rangschikken?",
          a: "Elke optie krijgt een plaats in de volgorde, maar stemmers hoeven alleen na te denken over hun top. De favorieten naar boven slepen is genoeg.",
        },
        {
          q: "Wat als twee opties gelijk staan?",
          a: "Staan opties in een ronde gelijk met de minste stemmen, dan vallen ze samen af. De resultatenpagina toont elke ronde, zodat je precies ziet hoe de winnaar er kwam.",
        },
        {
          q: "Is het gratis?",
          a: withPro("Ja, tot 20 stemmers per poll, en zonder account.", "Pro geeft onbeperkt stemmers en nog een paar extra’s."),
        },
      ],
    },
  },
  fr: {
    metaTitle: "Sondage par classement gratuit, sans inscription · Pickly",
    description:
      "Créez un sondage par classement en une minute. Les votants font glisser les options dans leur ordre, et Pickly organise un second tour instantané pour trouver le gagnant soutenu par la majorité du groupe. Gratuit, sans compte.",
    content: {
      starter: "ranked",
      path: "/ranked-choice-poll",
      title: "Créez un sondage par classement en une minute",
      intro:
        "Ajoutez les options, partagez un seul lien, et laissez chacun les faire glisser dans son ordre. Pickly organise un second tour instantané : le gagnant est l’option que soutient la majorité du groupe, pas seulement celle qui a les fans les plus bruyants.",
      cta: "Lancer un sondage par classement",
      visual: <RunoffExample />,
      steps: [
        {
          title: "Ajoutez les options",
          body: "Des noms d’équipe aux destinations de vacances : du texte, des dates, des heures ou des lieux sur la carte. Entre 2 et 20 options.",
        },
        {
          title: "Partagez un seul lien",
          body: "Les votants l’ouvrent sur n’importe quel appareil et font glisser les options dans leur ordre. Pas d’application, pas de compte, quelques secondes chacun.",
        },
        {
          title: "Suivez les tours",
          body: "Les résultats se mettent à jour en direct et montrent chaque tour du décompte, pour que chacun voie pourquoi le gagnant a gagné.",
        },
      ],
      sections: [
        {
          heading: "Qu’est-ce que le vote par classement ?",
          body: (
            <>
              <p>
                Au lieu de choisir une seule option, chaque votant classe les options par ordre de préférence. C&apos;est
                cette information en plus qui rend le résultat plus juste.
              </p>
              <p>
                Pickly compte les bulletins par second tour instantané. Si une option est le premier choix de plus de
                la moitié des votants, elle gagne. Sinon, l&apos;option qui a le moins de premiers choix est éliminée, et
                les bulletins de ses votants passent à leur choix suivant. On recommence jusqu&apos;à ce qu&apos;une
                option ait la majorité.
              </p>
            </>
          ),
        },
        {
          heading: "Pourquoi c’est mieux qu’un vote simple",
          body: (
            <>
              <p>
                Avec un vote simple, deux options proches se partagent leurs partisans, et une troisième gagne avec
                moins de la moitié du groupe derrière elle. Dans l&apos;exemple ci-dessus, Lupo Pizza a le plus de
                premiers choix, mais cinq des neuf votants préfèrent Thai Corner.
              </p>
              <p>
                Le classement supprime aussi le vote tactique. Vous pouvez mettre votre vrai favori en premier sans
                craindre de gaspiller votre voix : s&apos;il est éliminé, votre bulletin compte encore pour votre
                choix suivant.
              </p>
            </>
          ),
        },
      ],
      faq: [
        {
          q: "Le vote par classement, c’est la même chose que le second tour instantané ?",
          a: "Le classement décrit le bulletin : les votants classent les options. Le second tour instantané est la façon la plus courante de compter ces bulletins, et c’est celle qu’utilise Pickly.",
        },
        {
          q: "Les votants doivent-ils classer toutes les options ?",
          a: "Chaque option reçoit une place dans l’ordre, mais les votants n’ont à se soucier que des premières. Faire glisser leurs favoris vers le haut suffit.",
        },
        {
          q: "Et si deux options sont à égalité ?",
          a: "Quand des options sont à égalité avec le moins de voix dans un tour, elles sont éliminées ensemble. La page des résultats montre chaque tour, pour voir exactement comment le gagnant s’est imposé.",
        },
        {
          q: "C’est gratuit ?",
          a: withPro("Oui, jusqu’à 20 votants par sondage, et sans compte.", "Pro ajoute des votants illimités et quelques autres extras."),
        },
      ],
    },
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const page = PAGES[locale];
  return {
    title: { absolute: page.metaTitle },
    description: page.description,
    alternates: localeAlternates(locale, "/ranked-choice-poll"),
  };
}

export default async function RankedChoicePollPage() {
  return <UseCasePage content={PAGES[await getLocale()].content} />;
}
