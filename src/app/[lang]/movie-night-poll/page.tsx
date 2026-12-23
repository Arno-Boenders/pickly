import type { Metadata } from "next";
import { Clapperboard } from "lucide-react";
import { ExampleOptions } from "@/components/landing/example-options";
import { UseCasePage, type UseCaseContent } from "@/components/landing/use-case-page";
import type { Locale } from "@/lib/i18n/config";
import { getLocale, localeAlternates } from "@/lib/i18n/server";
import { withPro } from "@/lib/show-pro";

type Page = { metaTitle: string; description: string; content: UseCaseContent };

const films = (label: string, genres: [string, string, string]) => (
  <ExampleOptions
    label={label}
    options={[
      { icon: Clapperboard, title: "Paddington 2", detail: `${genres[0]} · 1h 43m`, link: true },
      { icon: Clapperboard, title: "Knives Out", detail: `${genres[1]} · 2h 10m`, link: true },
      { icon: Clapperboard, title: "Spirited Away", detail: `${genres[2]} · 2h 5m`, link: true },
    ]}
  />
);

const PAGES: Record<Locale, Page> = {
  en: {
    metaTitle: "Movie night poll: let the group pick the film · Pickly",
    description:
      "Can't agree on a film? Add a few titles with their trailers, share one link, and let everyone rank them or swipe through. Pickly picks the film most of you want to watch. Free, no sign-up.",
    content: {
      starter: "movie",
      path: "/movie-night-poll",
      title: "Movie night? Let the group pick the film.",
      intro:
        "Skip the half hour of scrolling and “I don't mind, you choose”. Add a few films, share one link, and everyone ranks them from their phone. Pickly finds the film most of you actually want to watch.",
      cta: "Start a movie poll",
      visual: films("Example films", ["Comedy", "Mystery", "Animation"]),
      steps: [
        {
          title: "Add the films",
          body: "Type the titles and add a link to each trailer or review, so nobody has to look them up. Or start from the genre template.",
        },
        {
          title: "Share one link",
          body: "Send it to the group chat or the people on the sofa. Voting works in any browser, no app and no account.",
        },
        {
          title: "Press play",
          body: "Results update live, so you can see the winner as soon as everyone has voted. Set the closing time to tonight, down to the minute.",
        },
      ],
      sections: [
        {
          heading: "Rank a shortlist, swipe a long list",
          body: (
            <>
              <p>
                With four or five films, a ranked poll works best: everyone puts them in order, and the winner is the
                film most of the group is happy with, not the one a single fan pushed hardest.
              </p>
              <p>
                Got a long watchlist? Make it a swipe poll. Everyone says yes or no to each film, one card at a time,
                and the film with the most yeses wins.
              </p>
            </>
          ),
        },
        {
          heading: "Genre first, then the title",
          body: (
            <>
              <p>
                When nobody knows what they&apos;re in the mood for, settle the genre first. The movie night template
                asks everyone to rank comedy, action, thriller, horror and more.
              </p>
              <p>
                Then make a second poll with a few films from the winning genre. Two quick votes beat an evening of
                debate.
              </p>
            </>
          ),
        },
      ],
      faq: [
        {
          q: "Does everyone need an account?",
          a: "No. Voters just open the link, and you don't need an account to make the poll either.",
        },
        {
          q: "Can people suggest a film I didn't add?",
          a: "Yes. Turn on voter suggestions and people can propose options; you approve or dismiss each one before it's added.",
        },
        {
          q: "Can I add the film posters?",
          a: "Yes. Any option can have a picture, so you can upload the poster next to the title.",
        },
        { q: "Is it free?", a: withPro("Yes, for up to 20 voters per poll, which covers any movie night.", "Pro has no limit.") },
      ],
    },
  },
  nl: {
    metaTitle: "Poll voor filmavond: laat de groep de film kiezen · Pickly",
    description:
      "Raken jullie het niet eens over een film? Zet er een paar titels met hun trailers in, deel één link, en laat iedereen ze rangschikken of erdoor swipen. Pickly kiest de film die de meesten willen zien. Gratis, zonder account.",
    content: {
      starter: "movie",
      path: "/movie-night-poll",
      title: "Filmavond? Laat de groep de film kiezen.",
      intro:
        "Sla het halfuur scrollen en “maakt mij niet uit, kies jij maar” over. Zet er een paar films in, deel één link, en iedereen rangschikt ze op zijn telefoon. Pickly vindt de film die de meesten echt willen zien.",
      cta: "Begin een filmpoll",
      visual: films("Voorbeeldfilms", ["Komedie", "Mysterie", "Animatie"]),
      steps: [
        {
          title: "Zet de films erin",
          body: "Typ de titels en voeg bij elke film een link naar de trailer of een recensie toe, zodat niemand ze hoeft op te zoeken. Of begin met het sjabloon voor genres.",
        },
        {
          title: "Deel één link",
          body: "Stuur hem naar de groepschat of naar de mensen in de zetel. Stemmen werkt in elke browser, zonder app en zonder account.",
        },
        {
          title: "Druk op play",
          body: "De resultaten veranderen live, dus je ziet de winnaar zodra iedereen gestemd heeft. Zet de sluitingstijd op vanavond, tot op de minuut.",
        },
      ],
      sections: [
        {
          heading: "Een korte lijst rangschikken, een lange lijst swipen",
          body: (
            <>
              <p>
                Met vier of vijf films werkt een poll met rangschikking het best: iedereen zet ze in volgorde, en de
                winnaar is de film waar de meesten blij mee zijn, niet die waar één fan het hardst voor duwde.
              </p>
              <p>
                Een lange kijklijst? Maak er een swipepoll van. Iedereen zegt ja of nee tegen elke film, kaart per
                kaart, en de film met de meeste ja&apos;s wint.
              </p>
            </>
          ),
        },
        {
          heading: "Eerst het genre, dan de titel",
          body: (
            <>
              <p>
                Weet niemand waar hij zin in heeft? Beslis dan eerst het genre. Het sjabloon voor filmavond laat
                iedereen komedie, actie, thriller, horror en meer rangschikken.
              </p>
              <p>
                Maak daarna een tweede poll met een paar films uit het winnende genre. Twee snelle stemmingen zijn beter
                dan een avond discussiëren.
              </p>
            </>
          ),
        },
      ],
      faq: [
        {
          q: "Heeft iedereen een account nodig?",
          a: "Nee. Stemmers openen gewoon de link, en jij hebt ook geen account nodig om de poll te maken.",
        },
        {
          q: "Kunnen mensen een film voorstellen die ik niet toevoegde?",
          a: "Ja. Zet voorstellen van stemmers aan en mensen kunnen opties voorstellen; jij keurt elk voorstel goed of af voor het toegevoegd wordt.",
        },
        {
          q: "Kan ik de filmposters toevoegen?",
          a: "Ja. Elke optie kan een afbeelding hebben, dus je kunt de poster naast de titel zetten.",
        },
        { q: "Is het gratis?", a: withPro("Ja, tot 20 stemmers per poll, genoeg voor elke filmavond.", "Pro heeft geen limiet.") },
      ],
    },
  },
  fr: {
    metaTitle: "Sondage soirée film : laissez le groupe choisir · Pickly",
    description:
      "Impossible de se mettre d’accord sur un film ? Ajoutez quelques titres avec leur bande-annonce, partagez un seul lien, et laissez chacun les classer ou les swiper. Pickly choisit le film que la plupart veulent voir. Gratuit, sans inscription.",
    content: {
      starter: "movie",
      path: "/movie-night-poll",
      title: "Soirée film ? Laissez le groupe choisir.",
      intro:
        "Oubliez la demi-heure à faire défiler les titres et les « ça m’est égal, choisis ». Ajoutez quelques films, partagez un seul lien, et chacun les classe depuis son téléphone. Pickly trouve le film que la plupart ont vraiment envie de voir.",
      cta: "Lancer un sondage de films",
      visual: films("Exemples de films", ["Comédie", "Policier", "Animation"]),
      steps: [
        {
          title: "Ajoutez les films",
          body: "Tapez les titres et ajoutez à chacun un lien vers la bande-annonce ou une critique, pour que personne n’ait à chercher. Ou partez du modèle par genre.",
        },
        {
          title: "Partagez un seul lien",
          body: "Envoyez-le dans la conversation de groupe ou aux personnes sur le canapé. Le vote fonctionne dans n’importe quel navigateur, sans application ni compte.",
        },
        {
          title: "Lancez le film",
          body: "Les résultats se mettent à jour en direct : vous voyez le gagnant dès que tout le monde a voté. Fixez la clôture à ce soir, à la minute près.",
        },
      ],
      sections: [
        {
          heading: "Classer une courte liste, swiper une longue",
          body: (
            <>
              <p>
                Avec quatre ou cinq films, un sondage par classement fonctionne le mieux : chacun les met dans
                l&apos;ordre, et le gagnant est le film qui plaît au plus grand nombre, pas celui qu&apos;un seul fan a
                le plus défendu.
              </p>
              <p>
                Une longue liste de films à voir ? Faites un sondage swipe. Chacun répond oui ou non à chaque film,
                une carte à la fois, et le film qui récolte le plus de oui gagne.
              </p>
            </>
          ),
        },
        {
          heading: "D’abord le genre, ensuite le titre",
          body: (
            <>
              <p>
                Quand personne ne sait de quoi il a envie, réglez d&apos;abord le genre. Le modèle soirée film demande
                à chacun de classer comédie, action, thriller, horreur et plus encore.
              </p>
              <p>
                Créez ensuite un deuxième sondage avec quelques films du genre gagnant. Deux votes rapides valent mieux
                qu&apos;une soirée de débat.
              </p>
            </>
          ),
        },
      ],
      faq: [
        {
          q: "Tout le monde a-t-il besoin d’un compte ?",
          a: "Non. Les votants ouvrent simplement le lien, et vous n’avez pas besoin de compte pour créer le sondage non plus.",
        },
        {
          q: "Peut-on proposer un film que je n’ai pas ajouté ?",
          a: "Oui. Activez les propositions des votants et chacun peut proposer des options ; vous approuvez ou écartez chacune avant qu’elle soit ajoutée.",
        },
        {
          q: "Puis-je ajouter les affiches ?",
          a: "Oui. Chaque option peut avoir une image, vous pouvez donc mettre l’affiche à côté du titre.",
        },
        {
          q: "C’est gratuit ?",
          a: withPro("Oui, jusqu’à 20 votants par sondage, ce qui suffit pour n’importe quelle soirée film.", "Pro n’a pas de limite."),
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
    alternates: localeAlternates(locale, "/movie-night-poll"),
  };
}

export default async function MovieNightPollPage() {
  return <UseCasePage content={PAGES[await getLocale()].content} />;
}
