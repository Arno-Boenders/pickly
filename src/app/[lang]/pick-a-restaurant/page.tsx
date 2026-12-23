import type { Metadata } from "next";
import { MapPin } from "lucide-react";
import { ExampleOptions } from "@/components/landing/example-options";
import { RunoffExample } from "@/components/landing/runoff-example";
import { UseCasePage, type UseCaseContent } from "@/components/landing/use-case-page";
import type { Locale } from "@/lib/i18n/config";
import { getLocale, localeAlternates } from "@/lib/i18n/server";
import { withPro } from "@/lib/show-pro";

type Page = { metaTitle: string; description: string; content: UseCaseContent };

const places = (label: string, km: (n: string) => string) => (
  <ExampleOptions
    label={label}
    options={[
      { icon: MapPin, title: "Lupo Pizza", detail: "Voorstraat 41, Utrecht", distance: km("0.8") },
      { icon: MapPin, title: "Thai Corner", detail: "Twijnstraat 12, Utrecht", distance: km("1.1") },
      { icon: MapPin, title: "Taverna Kreta", detail: "Lange Nieuwstraat 3, Utrecht", distance: km("1.4") },
    ]}
  />
);

const PAGES: Record<Locale, Page> = {
  en: {
    metaTitle: "Where should we eat? Let the group vote · Pickly",
    description:
      "Pick a few restaurants from the map, send one link to the group chat, and let everyone rank them. Pickly finds the place most of you are happy with. Free, no sign-up.",
    content: {
      starter: "restaurant",
      path: "/pick-a-restaurant",
      title: "Where should we eat? Put it to a vote.",
      intro:
        "Pick a few places from the map, drop one link in the group chat, and let everyone rank them. Pickly finds the restaurant most of the group is happy with, so nobody has to play referee.",
      cta: "Start a restaurant poll",
      visual: places("Example restaurants", (n) => `${n} km`),
      steps: [
        {
          title: "Add the places",
          body: "Search for a restaurant, tap one on the map, or list every restaurant, bar and café in view and pick from there.",
        },
        {
          title: "Share one link",
          body: "Paste it in WhatsApp, Slack or wherever the group talks. Voting takes a few seconds and works on any phone.",
        },
        {
          title: "Go and eat",
          body: "Everyone drags the places into their order. Results update live, and the poll closes on its own, after a day unless you pick another time.",
        },
      ],
      sections: [
        {
          heading: "Why ranking beats a show of hands",
          body: (
            <>
              <p>
                With five people and four restaurants, a quick vote often picks the place two people loved and three
                people can&apos;t stand. Ranking fixes that.
              </p>
              <p>
                When nothing has a majority, the place with the fewest first choices drops out and those votes move to
                each person&apos;s next pick. The winner is the restaurant the group can actually agree on.
              </p>
            </>
          ),
          aside: <RunoffExample />,
        },
        {
          heading: "Everyone sees how far it is",
          body: (
            <p>
              Places come with their address and a map. Voters who share their location see how far each option is
              from them, so the person across town can rank the nearby places higher without having to say so in the
              chat.
            </p>
          ),
        },
      ],
      faq: [
        {
          q: "Does everyone need to download an app?",
          a: "No. Pickly runs in the browser, so voters just open the link. Nobody needs an account either, including you.",
        },
        {
          q: "How many people can vote?",
          a: withPro("Up to 20 per poll on the free plan, which covers most dinners.", "Pro has no limit."),
        },
        {
          q: "Can I add places that aren't on the map?",
          a: "Yes. Type any name and address and it works as an option. Picking from the map just adds the location and the distance for voters.",
        },
        {
          q: "Can people vote for more than one place?",
          a: "In a ranked poll everyone orders all the places. If you'd rather have people tick every place they're fine with, switch the poll to “Pick several” before you create it.",
        },
      ],
    },
  },
  nl: {
    metaTitle: "Waar gaan we eten? Laat de groep stemmen · Pickly",
    description:
      "Kies een paar restaurants op de kaart, stuur één link naar de groepschat en laat iedereen ze rangschikken. Pickly vindt de zaak waar de meesten tevreden mee zijn. Gratis, zonder account.",
    content: {
      starter: "restaurant",
      path: "/pick-a-restaurant",
      title: "Waar gaan we eten? Leg het voor aan de groep.",
      intro:
        "Kies een paar zaken op de kaart, zet één link in de groepschat en laat iedereen ze rangschikken. Pickly vindt het restaurant waar het grootste deel van de groep tevreden mee is, zodat niemand scheidsrechter hoeft te spelen.",
      cta: "Begin een restaurantpoll",
      visual: places("Voorbeeldrestaurants", (n) => `${n.replace(".", ",")} km`),
      steps: [
        {
          title: "Zet de zaken erin",
          body: "Zoek een restaurant, tik er een aan op de kaart, of toon alle restaurants, cafés en bars in beeld en kies daaruit.",
        },
        {
          title: "Deel één link",
          body: "Plak hem in WhatsApp, Slack of waar de groep ook praat. Stemmen duurt een paar seconden en werkt op elke telefoon.",
        },
        {
          title: "Ga eten",
          body: "Iedereen sleept de zaken in zijn volgorde. De resultaten veranderen live, en de poll sluit vanzelf, na een dag tenzij je een ander moment kiest.",
        },
      ],
      sections: [
        {
          heading: "Waarom rangschikken beter werkt dan handen opsteken",
          body: (
            <>
              <p>
                Met vijf mensen en vier restaurants kiest een snelle stemming vaak de zaak waar twee mensen dol op zijn
                en drie mensen niet tegen kunnen. Rangschikken lost dat op.
              </p>
              <p>
                Heeft niets een meerderheid, dan valt de zaak met de minste eerste keuzes af, en gaan die stemmen naar
                ieders volgende keuze. De winnaar is het restaurant waar de groep het echt over eens kan zijn.
              </p>
            </>
          ),
          aside: <RunoffExample />,
        },
        {
          heading: "Iedereen ziet hoe ver het is",
          body: (
            <p>
              Zaken komen met hun adres en een kaart. Stemmers die hun locatie delen, zien hoe ver elke optie van hen
              ligt, zodat wie aan de andere kant van de stad woont, de zaken dichtbij hoger kan zetten zonder het in de
              chat te moeten zeggen.
            </p>
          ),
        },
      ],
      faq: [
        {
          q: "Moet iedereen een app downloaden?",
          a: "Nee. Pickly werkt in de browser, dus stemmers openen gewoon de link. Niemand heeft een account nodig, jij ook niet.",
        },
        {
          q: "Hoeveel mensen kunnen stemmen?",
          a: withPro("Tot 20 per poll met het gratis plan, genoeg voor de meeste etentjes.", "Pro heeft geen limiet."),
        },
        {
          q: "Kan ik zaken toevoegen die niet op de kaart staan?",
          a: "Ja. Typ een naam en een adres en het werkt als optie. Kiezen op de kaart voegt alleen de locatie en de afstand voor stemmers toe.",
        },
        {
          q: "Kunnen mensen op meer dan één zaak stemmen?",
          a: "In een poll met rangschikking zet iedereen alle zaken in volgorde. Wil je liever dat mensen elke zaak aanvinken die ze oké vinden? Kies dan “Meerdere kiezen” voor je de poll maakt.",
        },
      ],
    },
  },
  fr: {
    metaTitle: "On mange où ? Laissez le groupe voter · Pickly",
    description:
      "Choisissez quelques restaurants sur la carte, envoyez un seul lien dans la conversation de groupe, et laissez chacun les classer. Pickly trouve l’adresse qui convient au plus grand nombre. Gratuit, sans inscription.",
    content: {
      starter: "restaurant",
      path: "/pick-a-restaurant",
      title: "On mange où ? Passez au vote.",
      intro:
        "Choisissez quelques adresses sur la carte, envoyez un seul lien dans la conversation de groupe, et laissez chacun les classer. Pickly trouve le restaurant qui convient au plus grand nombre, pour que personne n’ait à jouer les arbitres.",
      cta: "Lancer un sondage de restaurants",
      visual: places("Exemples de restaurants", (n) => `${n.replace(".", ",")} km`),
      steps: [
        {
          title: "Ajoutez les adresses",
          body: "Cherchez un restaurant, touchez-en un sur la carte, ou affichez tous les restaurants, bars et cafés de la zone et choisissez parmi eux.",
        },
        {
          title: "Partagez un seul lien",
          body: "Collez-le dans WhatsApp, Slack ou là où le groupe discute. Voter prend quelques secondes et fonctionne sur n’importe quel téléphone.",
        },
        {
          title: "Allez manger",
          body: "Chacun fait glisser les adresses dans son ordre. Les résultats se mettent à jour en direct, et le sondage se clôture tout seul, après un jour sauf si vous choisissez une autre heure.",
        },
      ],
      sections: [
        {
          heading: "Pourquoi classer vaut mieux qu’un vote à main levée",
          body: (
            <>
              <p>
                À cinq personnes et quatre restaurants, un vote rapide choisit souvent l&apos;adresse que deux
                personnes adorent et que trois ne supportent pas. Le classement règle ça.
              </p>
              <p>
                Quand aucune option n&apos;a la majorité, celle qui a le moins de premiers choix est éliminée et ses
                voix passent au choix suivant de chacun. Le gagnant est le restaurant sur lequel le groupe peut
                vraiment s&apos;accorder.
              </p>
            </>
          ),
          aside: <RunoffExample />,
        },
        {
          heading: "Chacun voit la distance",
          body: (
            <p>
              Les adresses viennent avec une carte. Les votants qui partagent leur position voient à quelle distance
              se trouve chaque option, pour que celui qui habite à l&apos;autre bout de la ville puisse mieux classer
              les adresses proches sans avoir à le dire dans la conversation.
            </p>
          ),
        },
      ],
      faq: [
        {
          q: "Faut-il que tout le monde télécharge une application ?",
          a: "Non. Pickly fonctionne dans le navigateur, les votants ouvrent simplement le lien. Personne n’a besoin de compte non plus, vous compris.",
        },
        {
          q: "Combien de personnes peuvent voter ?",
          a: withPro("Jusqu’à 20 par sondage avec l’offre gratuite, ce qui suffit pour la plupart des dîners.", "Pro n’a pas de limite."),
        },
        {
          q: "Puis-je ajouter des adresses qui ne sont pas sur la carte ?",
          a: "Oui. Tapez un nom et une adresse, et cela fonctionne comme option. Choisir sur la carte ajoute seulement la position et la distance pour les votants.",
        },
        {
          q: "Peut-on voter pour plusieurs adresses ?",
          a: "Dans un sondage par classement, chacun ordonne toutes les adresses. Si vous préférez que chacun coche toutes celles qui lui conviennent, passez le sondage en « Choix multiple » avant de le créer.",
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
    alternates: localeAlternates(locale, "/pick-a-restaurant"),
  };
}

export default async function PickARestaurantPage() {
  return <UseCasePage content={PAGES[await getLocale()].content} />;
}
