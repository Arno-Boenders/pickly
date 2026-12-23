import type { Metadata } from "next";
import { CheckSquare, Heart, ListOrdered, Star } from "lucide-react";
import { ExampleOptions } from "@/components/landing/example-options";
import { RunoffExample } from "@/components/landing/runoff-example";
import { UseCasePage, type UseCaseContent } from "@/components/landing/use-case-page";
import type { Locale } from "@/lib/i18n/config";
import { getLocale, localeAlternates } from "@/lib/i18n/server";
import { withPro } from "@/lib/show-pro";

type Page = { metaTitle: string; description: string; content: UseCaseContent };

const ways = (label: string, rows: [string, string][]) => (
  <ExampleOptions
    label={label}
    options={rows.map(([title, detail], i) => ({ icon: [ListOrdered, Star, Heart, CheckSquare][i], title, detail }))}
  />
);

const PAGES: Record<Locale, Page> = {
  en: {
    metaTitle: "Group decision maker: let everyone vote · Pickly",
    description:
      "Stop going round in circles in the group chat. Add the options, share one link, and let everyone rank, rate, swipe or tick. Pickly picks the option most of the group backs. Free, no sign-up.",
    content: {
      starter: "ranked",
      path: "/group-decision-maker",
      title: "Make the group decision in one link",
      intro:
        "When the group chat can't agree, put it to a vote. Add the options, share one link, and everyone votes from their phone in a few seconds. Pickly works out the option most of the group is happy with.",
      cta: "Start a group decision",
      visual: ways("Ways to vote", [
        ["Ranked", "Drag the options into order; an instant runoff finds the winner"],
        ["Score", "Give every option 1 to 5 stars; the best average wins"],
        ["Swipe", "Yes or no, one card at a time; quick for long lists"],
        ["Pick several", "Tick everything that works; the most ticks wins"],
      ]),
      steps: [
        {
          title: "Add the options",
          body: "Type them, pick dates and times, add pictures, or find places on the map. Up to 20 options, or start from a ready-made template.",
        },
        {
          title: "Share one link",
          body: "Drop it in WhatsApp, Slack or an email. Voters open it in the browser: no app, and nobody needs an account.",
        },
        {
          title: "Let the votes decide",
          body: "Results update live as people vote. The poll closes on its own, after a day unless you choose another time.",
        },
      ],
      sections: [
        {
          heading: "Pick the right way to vote",
          body: (
            <>
              <p>
                For one winner, like a restaurant or a name, use a ranked poll: everyone puts the options in order, and
                nobody&apos;s vote is wasted on a favourite that drops out.
              </p>
              <p>
                To compare things on their own merits, like designs or holiday cottages, use score. To thin out a long
                list fast, swipe. And to find a date or time that suits most people, let everyone tick every option
                they can make.
              </p>
            </>
          ),
        },
        {
          heading: "A result nobody has to defend",
          body: (
            <>
              <p>
                A show of hands rewards whoever speaks first, and a plain vote can pick the option two people love and
                three can&apos;t stand. Ranking avoids both: when nothing has a majority, the option with the fewest
                first choices drops out and its votes move on, round by round.
              </p>
              <p>
                Everyone can see the results and every round of the count, so the outcome is clear without anyone
                having to play referee.
              </p>
            </>
          ),
          aside: <RunoffExample />,
        },
      ],
      faq: [
        {
          q: "Do people need an account to vote?",
          a: "No. Voters just open the link. You don't need an account to make a poll either, though a free one keeps your polls in one place.",
        },
        {
          q: "Can I change the poll after sharing it?",
          a: "Yes. You can add, rename and remove options, and change the closing time. Once someone has voted, the voting style stays as it is so their ballot still counts.",
        },
        {
          q: "Can people see who voted for what?",
          a: "No. Results show the totals and the rounds of the count, not anyone's ballot. If you invite people by email, you see who has voted, but never how.",
        },
        { q: "Is it free?", a: withPro("Yes, for up to 20 voters per poll.", "Pro adds unlimited voters and open polls.") },
      ],
    },
  },
  nl: {
    metaTitle: "Samen beslissen: laat iedereen stemmen · Pickly",
    description:
      "Stop met rondjes draaien in de groepschat. Zet de opties erin, deel één link, en laat iedereen rangschikken, scoren, swipen of aanvinken. Pickly kiest de optie die het grootste deel van de groep steunt. Gratis, zonder account.",
    content: {
      starter: "ranked",
      path: "/group-decision-maker",
      title: "Beslis als groep met één link",
      intro:
        "Raakt de groepschat het niet eens? Leg het voor aan een stemming. Zet de opties erin, deel één link, en iedereen stemt in een paar seconden op zijn telefoon. Pickly zoekt de optie waar het grootste deel van de groep tevreden mee is.",
      cta: "Begin een groepsbeslissing",
      visual: ways("Manieren van stemmen", [
        ["Rangschikken", "Sleep de opties in volgorde; een instant runoff vindt de winnaar"],
        ["Score", "Geef elke optie 1 tot 5 sterren; het beste gemiddelde wint"],
        ["Swipen", "Ja of nee, kaart per kaart; snel voor lange lijsten"],
        ["Meerdere kiezen", "Vink alles aan wat werkt; de meeste vinkjes winnen"],
      ]),
      steps: [
        {
          title: "Zet de opties erin",
          body: "Typ ze, kies datums en tijden, voeg afbeeldingen toe, of zoek plaatsen op de kaart. Tot 20 opties, of begin met een kant-en-klaar sjabloon.",
        },
        {
          title: "Deel één link",
          body: "Zet hem in WhatsApp, Slack of een e-mail. Stemmers openen hem in de browser: geen app, en niemand heeft een account nodig.",
        },
        {
          title: "Laat de stemmen beslissen",
          body: "De resultaten veranderen live terwijl mensen stemmen. De poll sluit vanzelf, na een dag tenzij je een ander moment kiest.",
        },
      ],
      sections: [
        {
          heading: "Kies de juiste manier van stemmen",
          body: (
            <>
              <p>
                Voor één winnaar, zoals een restaurant of een naam, gebruik je rangschikken: iedereen zet de opties in
                volgorde, en niemands stem gaat verloren aan een favoriet die afvalt.
              </p>
              <p>
                Om dingen elk op hun eigen waarde te vergelijken, zoals ontwerpen of vakantiehuisjes, gebruik je score.
                Om een lange lijst snel uit te dunnen, swipe je. En om een datum of tijdstip te vinden dat de meesten
                past, laat je iedereen elke optie aanvinken waarop hij kan.
              </p>
            </>
          ),
        },
        {
          heading: "Een uitslag die niemand hoeft te verdedigen",
          body: (
            <>
              <p>
                Handen opsteken beloont wie het eerst spreekt, en een gewone stemming kan de optie kiezen waar twee
                mensen dol op zijn en drie niet tegen kunnen. Rangschikken vermijdt allebei: heeft niets een
                meerderheid, dan valt de optie met de minste eerste keuzes af en gaan haar stemmen verder, ronde per
                ronde.
              </p>
              <p>
                Iedereen ziet de resultaten en elke telronde, dus de uitslag is duidelijk zonder dat iemand
                scheidsrechter hoeft te spelen.
              </p>
            </>
          ),
          aside: <RunoffExample />,
        },
      ],
      faq: [
        {
          q: "Hebben mensen een account nodig om te stemmen?",
          a: "Nee. Stemmers openen gewoon de link. Jij hebt ook geen account nodig om een poll te maken, al houdt een gratis account je polls op één plek bij elkaar.",
        },
        {
          q: "Kan ik de poll aanpassen nadat ik hem gedeeld heb?",
          a: "Ja. Je kunt opties toevoegen, hernoemen en verwijderen, en de sluitingstijd aanpassen. Zodra iemand gestemd heeft, blijft de manier van stemmen zoals ze is, zodat die stem blijft tellen.",
        },
        {
          q: "Kunnen mensen zien wie wat stemde?",
          a: "Nee. De resultaten tonen de totalen en de telrondes, niet iemands stem. Nodig je mensen per e-mail uit, dan zie je wie gestemd heeft, maar nooit wat.",
        },
        { q: "Is het gratis?", a: withPro("Ja, tot 20 stemmers per poll.", "Pro geeft onbeperkt stemmers en open polls.") },
      ],
    },
  },
  fr: {
    metaTitle: "Décider à plusieurs : laissez chacun voter · Pickly",
    description:
      "Arrêtez de tourner en rond dans la conversation de groupe. Ajoutez les options, partagez un seul lien, et laissez chacun classer, noter, swiper ou cocher. Pickly choisit l’option que soutient la majorité du groupe. Gratuit, sans inscription.",
    content: {
      starter: "ranked",
      path: "/group-decision-maker",
      title: "Prenez la décision de groupe avec un seul lien",
      intro:
        "Quand la conversation de groupe n’arrive pas à se mettre d’accord, passez au vote. Ajoutez les options, partagez un seul lien, et chacun vote depuis son téléphone en quelques secondes. Pickly trouve l’option qui convient au plus grand nombre.",
      cta: "Lancer une décision de groupe",
      visual: ways("Façons de voter", [
        ["Classement", "Faites glisser les options dans l’ordre ; un second tour instantané trouve le gagnant"],
        ["Note", "Donnez de 1 à 5 étoiles à chaque option ; la meilleure moyenne gagne"],
        ["Swipe", "Oui ou non, une carte à la fois ; rapide pour les longues listes"],
        ["Choix multiple", "Cochez tout ce qui convient ; le plus coché gagne"],
      ]),
      steps: [
        {
          title: "Ajoutez les options",
          body: "Tapez-les, choisissez des dates et des heures, ajoutez des images, ou trouvez des lieux sur la carte. Jusqu’à 20 options, ou partez d’un modèle tout prêt.",
        },
        {
          title: "Partagez un seul lien",
          body: "Envoyez-le sur WhatsApp, Slack ou par e-mail. Les votants l’ouvrent dans le navigateur : pas d’application, et personne n’a besoin de compte.",
        },
        {
          title: "Laissez les votes décider",
          body: "Les résultats se mettent à jour en direct. Le sondage se clôture tout seul, après un jour sauf si vous choisissez une autre heure.",
        },
      ],
      sections: [
        {
          heading: "Choisissez la bonne façon de voter",
          body: (
            <>
              <p>
                Pour un seul gagnant, comme un restaurant ou un nom, utilisez le classement : chacun ordonne les
                options, et personne ne gaspille sa voix sur un favori qui est éliminé.
              </p>
              <p>
                Pour juger chaque chose pour elle-même, comme des designs ou des gîtes, utilisez la note. Pour réduire
                vite une longue liste, swipez. Et pour trouver une date ou une heure qui arrange le plus de monde,
                laissez chacun cocher toutes les options qui lui conviennent.
              </p>
            </>
          ),
        },
        {
          heading: "Un résultat que personne n’a à défendre",
          body: (
            <>
              <p>
                Le vote à main levée favorise celui qui parle en premier, et un vote simple peut choisir l&apos;option
                que deux personnes adorent et que trois ne supportent pas. Le classement évite les deux : quand aucune
                option n&apos;a la majorité, celle qui a le moins de premiers choix est éliminée et ses voix sont
                reportées, tour après tour.
              </p>
              <p>
                Chacun voit les résultats et chaque tour du décompte : le résultat est clair sans que personne ait à
                jouer les arbitres.
              </p>
            </>
          ),
          aside: <RunoffExample />,
        },
      ],
      faq: [
        {
          q: "Faut-il un compte pour voter ?",
          a: "Non. Les votants ouvrent simplement le lien. Vous n’avez pas besoin de compte pour créer un sondage non plus, même si un compte gratuit rassemble vos sondages.",
        },
        {
          q: "Puis-je modifier le sondage après l’avoir partagé ?",
          a: "Oui. Vous pouvez ajouter, renommer et supprimer des options, et changer l’heure de clôture. Dès que quelqu’un a voté, la façon de voter ne change plus, pour que son bulletin compte toujours.",
        },
        {
          q: "Peut-on voir qui a voté quoi ?",
          a: "Non. Les résultats montrent les totaux et les tours du décompte, pas les bulletins. Si vous invitez des gens par e-mail, vous voyez qui a voté, mais jamais comment.",
        },
        { q: "C’est gratuit ?", a: withPro("Oui, jusqu’à 20 votants par sondage.", "Pro ajoute des votants et des sondages ouverts illimités.") },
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
    alternates: localeAlternates(locale, "/group-decision-maker"),
  };
}

export default async function GroupDecisionMakerPage() {
  return <UseCasePage content={PAGES[await getLocale()].content} />;
}
