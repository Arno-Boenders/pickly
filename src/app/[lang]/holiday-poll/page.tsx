import type { Metadata } from "next";
import { Plane } from "lucide-react";
import { ExampleOptions } from "@/components/landing/example-options";
import { UseCasePage, type UseCaseContent } from "@/components/landing/use-case-page";
import type { Locale } from "@/lib/i18n/config";
import { getLocale, localeAlternates } from "@/lib/i18n/server";
import { withPro } from "@/lib/show-pro";

type Page = { metaTitle: string; description: string; content: UseCaseContent };

const trips = (label: string, rows: [string, string][]) => (
  <ExampleOptions label={label} options={rows.map(([title, detail]) => ({ icon: Plane, title, detail, link: true }))} />
);

const PAGES: Record<Locale, Page> = {
  en: {
    metaTitle: "Holiday poll: plan a group trip everyone wants · Pickly",
    description:
      "Collect the trip ideas, share one link, and let everyone rate each one from 1 to 5 stars. Pickly shows which trip the whole group likes most, before anyone books. Free, no sign-up.",
    content: {
      starter: "trip",
      path: "/holiday-poll",
      title: "Plan the group trip everyone actually wants",
      intro:
        "Put the trip ideas in one poll, with the price and a link to each place, and let everyone rate them. Pickly shows which trip the whole group likes most, before anyone books anything.",
      cta: "Start a trip poll",
      visual: trips("Example trips", [
        ["City break in Lisbon", "€420 each, four nights"],
        ["Cabin in the Ardennes", "€180 each, a long weekend"],
        ["Beach week in Crete", "€650 each, flights included"],
      ]),
      steps: [
        {
          title: "Collect the ideas",
          body: "Add each trip with its price and a link to the house, hotel or flights. Upload a photo if you like, or start from the trip template.",
        },
        {
          title: "Share one link",
          body: "Everyone rates every idea from 1 to 5 stars, in the browser, without an app or an account.",
        },
        {
          title: "Book the winner",
          body: "The trip with the best average rating wins. Results update live, and the poll closes at the time you set.",
        },
      ],
      sections: [
        {
          heading: "Why rate trips instead of voting for one",
          body: (
            <>
              <p>
                Trips are big decisions, and most people could be talked into more than one. A rating shows that:
                someone might give the beach five stars and the cabin four, where a single vote would only tell you
                about the beach.
              </p>
              <p>
                Because every idea is rated on its own, a trip that everyone finds pretty good can beat one that half
                the group loves and the other half dreads. That&apos;s usually the trip you want to book.
              </p>
            </>
          ),
        },
        {
          heading: "Then find the dates",
          body: (
            <p>
              Once the group knows where, settle when. Make a second poll with the possible weekends or weeks, and
              everyone ticks the ones they can make. Pickly shows the dates that suit the most people.
            </p>
          ),
        },
      ],
      faq: [
        {
          q: "Can I put the price with each option?",
          a: "Yes. Every option can have a price, a link and a picture, so everyone compares the same information.",
        },
        {
          q: "What if two trips end up level?",
          a: "The results say it's a tie at the top and show both, so the group can decide between just those two, or run a quick second poll.",
        },
        {
          q: "Can people suggest a trip I didn't think of?",
          a: "Yes. Turn on voter suggestions and people can propose options; you approve or dismiss each one before it's added.",
        },
        { q: "Is it free?", a: withPro("Yes, for up to 20 voters per poll, and without an account.", "Pro has no limit on voters.") },
      ],
    },
  },
  nl: {
    metaTitle: "Vakantiepoll: plan een groepsreis die iedereen wil · Pickly",
    description:
      "Verzamel de reisideeën, deel één link, en laat iedereen elk idee 1 tot 5 sterren geven. Pickly toont welke reis de hele groep het leukst vindt, nog voor iemand boekt. Gratis, zonder account.",
    content: {
      starter: "trip",
      path: "/holiday-poll",
      title: "Plan de groepsreis die iedereen echt wil",
      intro:
        "Zet de reisideeën in één poll, met de prijs en een link naar elke plek, en laat iedereen ze een score geven. Pickly toont welke reis de hele groep het leukst vindt, nog voor iemand iets boekt.",
      cta: "Begin een reispoll",
      visual: trips("Voorbeeldreizen", [
        ["Citytrip naar Lissabon", "€420 per persoon, vier nachten"],
        ["Hutje in de Ardennen", "€180 per persoon, een lang weekend"],
        ["Strandweek op Kreta", "€650 per persoon, vluchten inbegrepen"],
      ]),
      steps: [
        {
          title: "Verzamel de ideeën",
          body: "Voeg elke reis toe met de prijs en een link naar het huis, het hotel of de vluchten. Upload een foto als je wilt, of begin met het reissjabloon.",
        },
        {
          title: "Deel één link",
          body: "Iedereen geeft elk idee 1 tot 5 sterren, in de browser, zonder app of account.",
        },
        {
          title: "Boek de winnaar",
          body: "De reis met de beste gemiddelde score wint. De resultaten veranderen live, en de poll sluit op het moment dat jij kiest.",
        },
      ],
      sections: [
        {
          heading: "Waarom reizen scoren in plaats van op één te stemmen",
          body: (
            <>
              <p>
                Een reis is een grote beslissing, en de meeste mensen zijn voor meer dan één idee te vinden. Een score
                toont dat: iemand geeft het strand misschien vijf sterren en het hutje vier, waar één stem je alleen
                iets over het strand zou vertellen.
              </p>
              <p>
                Omdat elk idee apart een score krijgt, kan een reis die iedereen best goed vindt, winnen van een reis
                waar de ene helft dol op is en de andere helft tegen opziet. Dat is meestal de reis die je wilt boeken.
              </p>
            </>
          ),
        },
        {
          heading: "Zoek daarna de datums",
          body: (
            <p>
              Weet de groep waar het heen gaat, beslis dan wanneer. Maak een tweede poll met de mogelijke weekends of
              weken, en iedereen vinkt aan wanneer hij kan. Pickly toont de datums die de meeste mensen passen.
            </p>
          ),
        },
      ],
      faq: [
        {
          q: "Kan ik bij elke optie de prijs zetten?",
          a: "Ja. Elke optie kan een prijs, een link en een afbeelding hebben, zodat iedereen dezelfde informatie vergelijkt.",
        },
        {
          q: "Wat als twee reizen gelijk eindigen?",
          a: "De resultaten tonen een gelijkspel aan de top en laten beide zien, zodat de groep tussen die twee kan kiezen, of een snelle tweede poll kan houden.",
        },
        {
          q: "Kunnen mensen een reis voorstellen waar ik niet aan dacht?",
          a: "Ja. Zet voorstellen van stemmers aan en mensen kunnen opties voorstellen; jij keurt elk voorstel goed of af voor het toegevoegd wordt.",
        },
        { q: "Is het gratis?", a: withPro("Ja, tot 20 stemmers per poll, en zonder account.", "Pro heeft geen limiet op stemmers.") },
      ],
    },
  },
  fr: {
    metaTitle: "Sondage vacances : organisez un voyage de groupe qui plaît à tous · Pickly",
    description:
      "Rassemblez les idées de voyage, partagez un seul lien, et laissez chacun les noter de 1 à 5 étoiles. Pickly montre le voyage que tout le groupe préfère, avant que quiconque réserve. Gratuit, sans inscription.",
    content: {
      starter: "trip",
      path: "/holiday-poll",
      title: "Organisez le voyage de groupe que tout le monde veut vraiment",
      intro:
        "Mettez les idées de voyage dans un seul sondage, avec le prix et un lien vers chaque endroit, et laissez chacun les noter. Pickly montre le voyage que tout le groupe préfère, avant que quiconque réserve quoi que ce soit.",
      cta: "Lancer un sondage de voyage",
      visual: trips("Exemples de voyages", [
        ["City trip à Lisbonne", "420 € par personne, quatre nuits"],
        ["Cabane dans les Ardennes", "180 € par personne, un long week-end"],
        ["Semaine de plage en Crète", "650 € par personne, vols compris"],
      ]),
      steps: [
        {
          title: "Rassemblez les idées",
          body: "Ajoutez chaque voyage avec son prix et un lien vers la maison, l’hôtel ou les vols. Ajoutez une photo si vous voulez, ou partez du modèle de voyage.",
        },
        {
          title: "Partagez un seul lien",
          body: "Chacun note chaque idée de 1 à 5 étoiles, dans le navigateur, sans application ni compte.",
        },
        {
          title: "Réservez le gagnant",
          body: "Le voyage avec la meilleure note moyenne l’emporte. Les résultats se mettent à jour en direct, et le sondage se clôture à l’heure que vous fixez.",
        },
      ],
      sections: [
        {
          heading: "Pourquoi noter les voyages plutôt que voter pour un seul",
          body: (
            <>
              <p>
                Un voyage est une grosse décision, et la plupart des gens pourraient se laisser convaincre par plus
                d&apos;une idée. Une note le montre : quelqu&apos;un peut donner cinq étoiles à la plage et quatre
                à la cabane, là où un seul vote ne vous parlerait que de la plage.
              </p>
              <p>
                Comme chaque idée est notée pour elle-même, un voyage que tout le monde trouve plutôt bien peut battre
                celui que la moitié du groupe adore et que l&apos;autre moitié redoute. C&apos;est généralement celui
                qu&apos;il faut réserver.
              </p>
            </>
          ),
        },
        {
          heading: "Trouvez ensuite les dates",
          body: (
            <p>
              Une fois la destination choisie, fixez quand. Créez un deuxième sondage avec les week-ends ou semaines
              possibles, et chacun coche ceux qui lui conviennent. Pickly montre les dates qui arrangent le plus de
              monde.
            </p>
          ),
        },
      ],
      faq: [
        {
          q: "Puis-je indiquer le prix de chaque option ?",
          a: "Oui. Chaque option peut avoir un prix, un lien et une image, pour que chacun compare les mêmes informations.",
        },
        {
          q: "Et si deux voyages finissent à égalité ?",
          a: "Les résultats indiquent une égalité en tête et montrent les deux, pour que le groupe choisisse entre ces deux-là, ou lance un rapide deuxième sondage.",
        },
        {
          q: "Peut-on proposer un voyage auquel je n’ai pas pensé ?",
          a: "Oui. Activez les propositions des votants et chacun peut proposer des options ; vous approuvez ou écartez chacune avant qu’elle soit ajoutée.",
        },
        {
          q: "C’est gratuit ?",
          a: withPro("Oui, jusqu’à 20 votants par sondage, et sans compte.", "Pro n’a pas de limite de votants."),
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
    alternates: localeAlternates(locale, "/holiday-poll"),
  };
}

export default async function HolidayPollPage() {
  return <UseCasePage content={PAGES[await getLocale()].content} />;
}
