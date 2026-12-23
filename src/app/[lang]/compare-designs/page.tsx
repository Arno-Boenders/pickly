import type { Metadata } from "next";
import { ImageIcon } from "lucide-react";
import { ExampleOptions } from "@/components/landing/example-options";
import { UseCasePage, type UseCaseContent } from "@/components/landing/use-case-page";
import type { Locale } from "@/lib/i18n/config";
import { getLocale, localeAlternates } from "@/lib/i18n/server";
import { withPro } from "@/lib/show-pro";

type Page = { metaTitle: string; description: string; content: UseCaseContent };

const designs = (label: string, details: [string, string, string]) => (
  <ExampleOptions
    label={label}
    options={["Logo A", "Logo B", "Logo C"].map((title, i) => ({ icon: ImageIcon, title, detail: details[i] }))}
  />
);

const PAGES: Record<Locale, Page> = {
  en: {
    metaTitle: "Compare designs: let people rate them · Pickly",
    description:
      "Upload your logo, poster or outfit options, share one link, and let people rate each design from 1 to 5 stars. See which one people like best, not just which got the most votes. Free, no sign-up.",
    content: {
      starter: "design",
      path: "/compare-designs",
      title: "Compare designs and see which one people like best",
      intro:
        "Upload the logos, posters, outfits or paint colours you're choosing between, share one link, and let everyone rate each one from 1 to 5 stars. The best average wins.",
      cta: "Start a design poll",
      visual: designs("Example designs", ["Rounded wordmark, teal", "Monogram, coral on cream", "Hand-drawn, black and white"]),
      steps: [
        {
          title: "Upload the designs",
          body: "Add each design as a picture with a short caption. PNG, JPEG and WebP all work, and the template gets you started.",
        },
        {
          title: "Share one link",
          body: "Send it to your team, clients or friends. They open it in any browser and rate each design, no account needed.",
        },
        {
          title: "Pick the favourite",
          body: "Results update live and rank the designs by average rating, so a clear favourite stands out.",
        },
      ],
      sections: [
        {
          heading: "Why stars beat a single vote",
          body: (
            <>
              <p>
                Ask people to pick one design and you only learn about their favourite. Ask them to rate every design
                and you learn which ones they could live with, too.
              </p>
              <p>
                Each design is rated on its own, so two similar designs don&apos;t split the vote, and a design
                everyone likes can beat one that a few people love and the rest don&apos;t.
              </p>
            </>
          ),
        },
        {
          heading: "Other ways to compare",
          body: (
            <>
              <p>
                Need a single winner from a shortlist? Switch the poll to ranked: everyone puts the designs in order and
                an instant runoff picks the one most people back.
              </p>
              <p>Sifting through a big batch of ideas? A swipe poll shows one design at a time for a quick yes or no.</p>
            </>
          ),
        },
      ],
      faq: [
        {
          q: "Who can see the designs?",
          a: "Anyone with the poll's link. Polls aren't listed anywhere or shown in search engines, but don't upload anything confidential.",
        },
        {
          q: "Do I need an account to upload pictures?",
          a: "No. Pictures are free for everyone. Every upload is checked for unsafe content before it's saved.",
        },
        {
          q: "Can voters see each other's ratings?",
          a: "No. Results show each design's average and its place, not anyone's individual ratings.",
        },
        {
          q: "Is it free?",
          a: withPro("Yes, for up to 20 voters per poll.", "Pro has no limit, which helps when you're asking a whole audience."),
        },
      ],
    },
  },
  nl: {
    metaTitle: "Ontwerpen vergelijken: laat mensen ze een score geven · Pickly",
    description:
      "Upload je logo-, poster- of outfitopties, deel één link, en laat mensen elk ontwerp 1 tot 5 sterren geven. Zie welk ontwerp mensen het mooist vinden, niet alleen welk de meeste stemmen kreeg. Gratis, zonder account.",
    content: {
      starter: "design",
      path: "/compare-designs",
      title: "Vergelijk ontwerpen en zie welk mensen het mooist vinden",
      intro:
        "Upload de logo’s, posters, outfits of verfkleuren waartussen je twijfelt, deel één link, en laat iedereen elk ontwerp 1 tot 5 sterren geven. Het beste gemiddelde wint.",
      cta: "Begin een ontwerppoll",
      visual: designs("Voorbeeldontwerpen", ["Afgerond woordmerk, petrol", "Monogram, koraal op crème", "Handgetekend, zwart-wit"]),
      steps: [
        {
          title: "Upload de ontwerpen",
          body: "Voeg elk ontwerp toe als afbeelding met een kort bijschrift. PNG, JPEG en WebP werken allemaal, en het sjabloon helpt je op weg.",
        },
        {
          title: "Deel één link",
          body: "Stuur hem naar je team, klanten of vrienden. Ze openen hem in elke browser en geven elk ontwerp een score, zonder account.",
        },
        {
          title: "Kies de favoriet",
          body: "De resultaten veranderen live en rangschikken de ontwerpen op gemiddelde score, zodat een duidelijke favoriet opvalt.",
        },
      ],
      sections: [
        {
          heading: "Waarom sterren beter werken dan één stem",
          body: (
            <>
              <p>
                Vraag je mensen één ontwerp te kiezen, dan leer je alleen hun favoriet kennen. Laat je ze elk ontwerp
                een score geven, dan weet je ook met welke ze kunnen leven.
              </p>
              <p>
                Elk ontwerp krijgt apart een score, dus twee gelijkaardige ontwerpen verdelen de stemmen niet, en een
                ontwerp dat iedereen goed vindt, kan winnen van een ontwerp waar een paar mensen dol op zijn en de rest
                niet.
              </p>
            </>
          ),
        },
        {
          heading: "Andere manieren om te vergelijken",
          body: (
            <>
              <p>
                Eén winnaar nodig uit een korte lijst? Kies dan rangschikken: iedereen zet de ontwerpen in volgorde en
                een instant runoff kiest het ontwerp dat de meesten steunen.
              </p>
              <p>Moet je door een grote stapel ideeën? Een swipepoll toont één ontwerp per keer voor een snelle ja of nee.</p>
            </>
          ),
        },
      ],
      faq: [
        {
          q: "Wie kan de ontwerpen zien?",
          a: "Iedereen met de link van de poll. Polls staan nergens in een lijst en verschijnen niet in zoekmachines, maar upload niets vertrouwelijks.",
        },
        {
          q: "Heb ik een account nodig om afbeeldingen te uploaden?",
          a: "Nee. Afbeeldingen zijn gratis voor iedereen. Elke upload wordt op ongepaste inhoud gecontroleerd voor hij bewaard wordt.",
        },
        {
          q: "Zien stemmers elkaars scores?",
          a: "Nee. De resultaten tonen het gemiddelde en de plaats van elk ontwerp, niet de scores van één persoon.",
        },
        {
          q: "Is het gratis?",
          a: withPro("Ja, tot 20 stemmers per poll.", "Pro heeft geen limiet, handig als je een heel publiek bevraagt."),
        },
      ],
    },
  },
  fr: {
    metaTitle: "Comparer des designs : laissez les gens les noter · Pickly",
    description:
      "Importez vos propositions de logo, d’affiche ou de tenue, partagez un seul lien, et laissez chacun noter chaque design de 1 à 5 étoiles. Voyez celui que les gens préfèrent, pas seulement celui qui a eu le plus de voix. Gratuit, sans inscription.",
    content: {
      starter: "design",
      path: "/compare-designs",
      title: "Comparez des designs et voyez celui que les gens préfèrent",
      intro:
        "Importez les logos, affiches, tenues ou couleurs de peinture entre lesquels vous hésitez, partagez un seul lien, et laissez chacun les noter de 1 à 5 étoiles. La meilleure moyenne l’emporte.",
      cta: "Lancer un sondage de designs",
      visual: designs("Exemples de designs", ["Logotype arrondi, bleu canard", "Monogramme, corail sur crème", "Dessiné à la main, noir et blanc"]),
      steps: [
        {
          title: "Importez les designs",
          body: "Ajoutez chaque design en image avec une courte légende. PNG, JPEG et WebP fonctionnent, et le modèle vous aide à démarrer.",
        },
        {
          title: "Partagez un seul lien",
          body: "Envoyez-le à votre équipe, à vos clients ou à vos amis. Ils l’ouvrent dans n’importe quel navigateur et notent chaque design, sans compte.",
        },
        {
          title: "Choisissez le favori",
          body: "Les résultats se mettent à jour en direct et classent les designs par note moyenne, pour qu’un favori clair ressorte.",
        },
      ],
      sections: [
        {
          heading: "Pourquoi des étoiles plutôt qu’un seul vote",
          body: (
            <>
              <p>
                Demandez aux gens de choisir un design et vous ne connaîtrez que leur favori. Demandez-leur de noter
                chaque design et vous saurez aussi lesquels leur conviendraient.
              </p>
              <p>
                Chaque design est noté pour lui-même : deux designs proches ne se partagent pas les voix, et un
                design que tout le monde apprécie peut battre celui que quelques-uns adorent et que les autres
                n&apos;aiment pas.
              </p>
            </>
          ),
        },
        {
          heading: "D’autres façons de comparer",
          body: (
            <>
              <p>
                Besoin d&apos;un seul gagnant dans une présélection ? Passez le sondage en classement : chacun
                ordonne les designs et un second tour instantané choisit celui que soutient la majorité.
              </p>
              <p>
                Beaucoup d&apos;idées à trier ? Un sondage swipe montre un design à la fois pour un oui ou un non
                rapide.
              </p>
            </>
          ),
        },
      ],
      faq: [
        {
          q: "Qui peut voir les designs ?",
          a: "Toute personne qui a le lien du sondage. Les sondages ne sont listés nulle part et n’apparaissent pas dans les moteurs de recherche, mais n’importez rien de confidentiel.",
        },
        {
          q: "Faut-il un compte pour importer des images ?",
          a: "Non. Les images sont gratuites pour tout le monde. Chaque image est vérifiée avant d’être enregistrée.",
        },
        {
          q: "Les votants voient-ils les notes des autres ?",
          a: "Non. Les résultats montrent la moyenne et la place de chaque design, pas les notes individuelles.",
        },
        {
          q: "C’est gratuit ?",
          a: withPro("Oui, jusqu’à 20 votants par sondage.", "Pro n’a pas de limite, pratique quand vous interrogez tout un public."),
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
    alternates: localeAlternates(locale, "/compare-designs"),
  };
}

export default async function CompareDesignsPage() {
  return <UseCasePage content={PAGES[await getLocale()].content} />;
}
