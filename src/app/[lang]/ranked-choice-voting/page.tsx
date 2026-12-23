import type { Metadata } from "next";
import Link from "next/link";
import { GuidePage, GuideSection } from "@/components/landing/guide-page";
import { RunoffExample } from "@/components/landing/runoff-example";
import { localePath, type Locale } from "@/lib/i18n/config";
import { getLocale, localeAlternates } from "@/lib/i18n/server";

const META: Record<Locale, { title: string; description: string; heading: string; lede: string; cta: string }> = {
  en: {
    title: "What is ranked-choice voting? A plain explanation · Pickly",
    description:
      "Ranked-choice voting lets everyone rank the options instead of picking one. Here's how the instant-runoff count works round by round, why it's fairer than a simple vote, and where it falls short.",
    heading: "What is ranked-choice voting?",
    lede: "Instead of picking one option, every voter puts the options in order. If nothing wins outright, the least popular option drops out and its votes move to each voter's next choice, until one option has a majority.",
    cta: "Start a ranked poll",
  },
  nl: {
    title: "Wat is stemmen met rangschikking? Een eenvoudige uitleg · Pickly",
    description:
      "Bij stemmen met rangschikking zet iedereen de opties in volgorde in plaats van er één te kiezen. Zo werkt de telling met instant runoff, ronde per ronde, waarom ze eerlijker is dan een gewone stemming, en waar ze tekortschiet.",
    heading: "Wat is stemmen met rangschikking?",
    lede: "In plaats van één optie te kiezen, zet elke stemmer de opties in volgorde. Wint niets meteen, dan valt de minst populaire optie af en gaan haar stemmen naar ieders volgende keuze, tot één optie een meerderheid heeft.",
    cta: "Begin een poll met rangschikking",
  },
  fr: {
    title: "Qu’est-ce que le vote par classement ? Une explication simple · Pickly",
    description:
      "Avec le vote par classement, chacun classe les options au lieu d’en choisir une. Voici comment fonctionne le décompte par second tour instantané, tour après tour, pourquoi il est plus juste qu’un vote simple, et où il atteint ses limites.",
    heading: "Qu’est-ce que le vote par classement ?",
    lede: "Au lieu de choisir une seule option, chaque votant les classe. Si aucune ne gagne d’emblée, la moins populaire est éliminée et ses voix passent au choix suivant de chacun, jusqu’à ce qu’une option ait la majorité.",
    cta: "Lancer un sondage par classement",
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const meta = META[locale];
  return {
    title: { absolute: meta.title },
    description: meta.description,
    alternates: localeAlternates(locale, "/ranked-choice-voting"),
  };
}

export default async function RankedChoiceVotingPage() {
  const locale = await getLocale();
  const meta = META[locale];
  const href = (path: string) => localePath(locale, path);
  return (
    <GuidePage
      path="/ranked-choice-voting"
      title={meta.heading}
      lede={meta.lede}
      cta={{ label: meta.cta, href: href("/create?starter=ranked") }}
    >
      {locale === "nl" ? <Dutch href={href} /> : locale === "fr" ? <French href={href} /> : <English href={href} />}
    </GuidePage>
  );
}

type BodyProps = { href: (path: string) => string };

function English({ href }: BodyProps) {
  return (
    <>
      <GuideSection heading="The short version">
        <p>
          In a normal vote you get one choice, and the option with the most votes wins, even if most people didn&apos;t
          want it. Ranked-choice voting asks for a little more: your first choice, your second, your third, and so on.
        </p>
        <p>
          That extra information lets the count find the option that a <strong>majority</strong> of the group can get
          behind, not just the one with the biggest single block of fans. The most common way to count ranked ballots
          is called an <strong>instant runoff</strong>, and that&apos;s what this page describes.
        </p>
      </GuideSection>

      <GuideSection heading="How the count works">
        <ol>
          <li>Count everyone&apos;s first choice.</li>
          <li>If one option has more than half of those votes, it wins and the count is over.</li>
          <li>
            If not, the option with the fewest votes is knocked out. Every ballot that had it first now counts for that
            voter&apos;s next choice that&apos;s still in the race.
          </li>
          <li>Count again, and repeat until one option has a majority.</li>
        </ol>
        <p>
          It&apos;s called an <em>instant</em> runoff because it gives the same answer as holding a new vote after each
          knockout (as long as nobody changes their mind), without making anyone vote twice. Here&apos;s a dinner vote
          between nine friends:
        </p>
        <RunoffExample />
        <p>
          Lupo Pizza led the first round, so a show of hands would have picked it. But four of nine isn&apos;t a
          majority, and the two Taverna Kreta fans both preferred Thai Corner to pizza. Once their votes moved, Thai
          Corner won five to four.
        </p>
      </GuideSection>

      <GuideSection heading="Why groups use it">
        <ul>
          <li>
            <strong>No split vote.</strong> Two similar options (two Italian places, two weekends in May) no longer
            split their fans and hand the win to something else.
          </li>
          <li>
            <strong>No tactical voting.</strong> You can put your real favourite first. If it drops out, your vote
            isn&apos;t wasted; it moves to your next choice.
          </li>
          <li>
            <strong>A winner most people accept.</strong> The final round always has a majority behind the winner, so
            fewer people feel steamrolled.
          </li>
          <li>
            <strong>It&apos;s quick for voters.</strong> Dragging a handful of options into order takes seconds, and
            people only need to care about their top few.
          </li>
        </ul>
      </GuideSection>

      <GuideSection heading="Where it falls short">
        <p>
          No voting method is perfect, and instant runoff has a known weak spot: it only looks at first choices when
          deciding what to knock out. An option that&apos;s almost everyone&apos;s <em>second</em> choice, but few
          people&apos;s first, can drop out early even though the whole group would have been happy with it.
        </p>
        <p>
          It also asks more of voters when the list is long. Ranking 15 options carefully is a chore. For long lists,
          rating each option, or a quick yes or no per option, often works better. The{" "}
          <Link href={href("/fair-group-decisions")}>guide to fair group decisions</Link> compares the methods side by
          side.
        </p>
      </GuideSection>

      <GuideSection heading="Where it's used">
        <p>
          Ranked-choice voting isn&apos;t just for picking restaurants. Australia has used it for its House of
          Representatives for over a century, Ireland uses it to elect its president, and in the United States it&apos;s
          used for elections in Maine and Alaska and for New York City&apos;s primaries. The Academy Awards have picked
          Best Picture with a ranked ballot since 2009.
        </p>
      </GuideSection>

      <GuideSection heading="Running a ranked-choice poll with friends">
        <p>
          You don&apos;t need to count anything by hand. On Pickly you add the options, share one link, and everyone
          drags the options into their order. The results page runs the instant runoff as votes arrive and shows every
          round, so the group can see exactly why the winner won. It&apos;s free for up to 20 voters, and nobody needs an
          account. See <Link href={href("/ranked-choice-poll")}>how a ranked poll works on Pickly</Link>.
        </p>
      </GuideSection>
    </>
  );
}

function Dutch({ href }: BodyProps) {
  return (
    <>
      <GuideSection heading="De korte versie">
        <p>
          Bij een gewone stemming heb je één keuze, en wint de optie met de meeste stemmen, ook als de meeste mensen
          ze niet wilden. Stemmen met rangschikking vraagt iets meer: je eerste keuze, je tweede, je derde, enzovoort.
        </p>
        <p>
          Met die extra informatie vindt de telling de optie waar een <strong>meerderheid</strong> van de groep achter
          kan staan, niet alleen die met het grootste blok fans. De meest gebruikte manier om gerangschikte stemmen te
          tellen heet <strong>instant runoff</strong>, en die beschrijft deze pagina.
        </p>
      </GuideSection>

      <GuideSection heading="Hoe de telling werkt">
        <ol>
          <li>Tel ieders eerste keuze.</li>
          <li>Heeft één optie meer dan de helft van die stemmen, dan wint ze en is de telling voorbij.</li>
          <li>
            Zo niet, dan valt de optie met de minste stemmen af. Elke stem die haar op één had, telt nu voor de volgende
            keuze van die stemmer die nog in de race is.
          </li>
          <li>Tel opnieuw, en herhaal tot één optie een meerderheid heeft.</li>
        </ol>
        <p>
          Het heet een <em>instant</em> runoff omdat het hetzelfde antwoord geeft als na elke afvaller opnieuw stemmen
          (zolang niemand van gedacht verandert), zonder dat iemand twee keer moet stemmen. Hier is een stemming over
          het avondeten tussen negen vrienden:
        </p>
        <RunoffExample />
        <p>
          Lupo Pizza stond voor na de eerste ronde, dus handen opsteken had die gekozen. Maar vier op negen is geen
          meerderheid, en de twee fans van Taverna Kreta verkozen allebei Thai Corner boven pizza. Toen hun stemmen
          doorschoven, won Thai Corner met vijf tegen vier.
        </p>
      </GuideSection>

      <GuideSection heading="Waarom groepen het gebruiken">
        <ul>
          <li>
            <strong>Geen verdeelde stemmen.</strong> Twee gelijkaardige opties (twee Italianen, twee weekends in mei)
            verdelen hun fans niet meer en geven de winst niet weg aan iets anders.
          </li>
          <li>
            <strong>Geen tactisch stemmen.</strong> Je kunt je echte favoriet bovenaan zetten. Valt die af, dan gaat je
            stem niet verloren; ze gaat naar je volgende keuze.
          </li>
          <li>
            <strong>Een winnaar die de meesten aanvaarden.</strong> In de laatste ronde staat er altijd een meerderheid
            achter de winnaar, dus minder mensen voelen zich overruled.
          </li>
          <li>
            <strong>Snel voor stemmers.</strong> Een handvol opties in volgorde slepen duurt seconden, en mensen hoeven
            alleen over hun top na te denken.
          </li>
        </ul>
      </GuideSection>

      <GuideSection heading="Waar het tekortschiet">
        <p>
          Geen enkele stemmethode is perfect, en instant runoff heeft een bekend zwak punt: om te beslissen wat afvalt,
          kijkt ze alleen naar eerste keuzes. Een optie die bijna ieders <em>tweede</em> keuze is, maar weinig mensen
          hun eerste, kan vroeg afvallen, terwijl de hele groep er tevreden mee was geweest.
        </p>
        <p>
          Bij een lange lijst vraagt het ook meer van stemmers. Vijftien opties zorgvuldig rangschikken is een klus. Voor
          lange lijsten werkt een score per optie, of een snelle ja of nee per optie, vaak beter. De{" "}
          <Link href={href("/fair-group-decisions")}>gids over eerlijk beslissen als groep</Link> zet de methodes naast
          elkaar.
        </p>
      </GuideSection>

      <GuideSection heading="Waar het gebruikt wordt">
        <p>
          Stemmen met rangschikking is niet alleen voor restaurants. Australië gebruikt het al meer dan een eeuw voor
          zijn Huis van Afgevaardigden, Ierland kiest er zijn president mee, en in de Verenigde Staten wordt het
          gebruikt bij verkiezingen in Maine en Alaska en bij de voorverkiezingen van New York. De Oscars kiezen de beste
          film sinds 2009 met een gerangschikt stembiljet.
        </p>
      </GuideSection>

      <GuideSection heading="Een poll met rangschikking houden met vrienden">
        <p>
          Je hoeft niets met de hand te tellen. Op Pickly zet je de opties erin, deel je één link, en sleept iedereen
          de opties in zijn volgorde. De resultatenpagina houdt de instant runoff terwijl de stemmen binnenkomen en
          toont elke ronde, zodat de groep precies ziet waarom de winnaar won. Het is gratis tot 20 stemmers, en niemand
          heeft een account nodig. Bekijk <Link href={href("/ranked-choice-poll")}>hoe een poll met rangschikking werkt op Pickly</Link>.
        </p>
      </GuideSection>
    </>
  );
}

function French({ href }: BodyProps) {
  return (
    <>
      <GuideSection heading="En bref">
        <p>
          Dans un vote classique, vous avez un seul choix, et l&apos;option qui récolte le plus de voix gagne, même si
          la plupart des gens n&apos;en voulaient pas. Le vote par classement demande un peu plus : votre premier
          choix, votre deuxième, votre troisième, et ainsi de suite.
        </p>
        <p>
          Cette information en plus permet au décompte de trouver l&apos;option qu&apos;une <strong>majorité</strong> du
          groupe peut soutenir, pas seulement celle qui a le plus gros noyau de fans. La façon la plus courante de
          compter des bulletins classés s&apos;appelle le <strong>second tour instantané</strong>, et c&apos;est ce que
          décrit cette page.
        </p>
      </GuideSection>

      <GuideSection heading="Comment se fait le décompte">
        <ol>
          <li>On compte le premier choix de chacun.</li>
          <li>Si une option a plus de la moitié de ces voix, elle gagne et le décompte s&apos;arrête.</li>
          <li>
            Sinon, l&apos;option qui a le moins de voix est éliminée. Chaque bulletin qui l&apos;avait en premier compte
            désormais pour le choix suivant de ce votant encore en course.
          </li>
          <li>On recompte, et on recommence jusqu&apos;à ce qu&apos;une option ait la majorité.</li>
        </ol>
        <p>
          On parle de second tour <em>instantané</em> parce que le résultat est le même que si l&apos;on revotait après
          chaque élimination (tant que personne ne change d&apos;avis), sans faire voter quiconque deux fois. Voici un
          vote pour le dîner entre neuf amis :
        </p>
        <RunoffExample />
        <p>
          Lupo Pizza menait au premier tour, un vote à main levée l&apos;aurait donc choisi. Mais quatre sur neuf, ce
          n&apos;est pas une majorité, et les deux fans de Taverna Kreta préféraient tous deux Thai Corner à la pizza.
          Une fois leurs voix reportées, Thai Corner l&apos;a emporté cinq contre quatre.
        </p>
      </GuideSection>

      <GuideSection heading="Pourquoi les groupes l’utilisent">
        <ul>
          <li>
            <strong>Pas de voix dispersées.</strong> Deux options proches (deux italiens, deux week-ends de mai) ne se
            partagent plus leurs fans au profit d&apos;une troisième.
          </li>
          <li>
            <strong>Pas de vote tactique.</strong> Vous pouvez mettre votre vrai favori en premier. S&apos;il est
            éliminé, votre voix n&apos;est pas perdue : elle passe à votre choix suivant.
          </li>
          <li>
            <strong>Un gagnant accepté par la plupart.</strong> Au dernier tour, le gagnant a toujours une majorité
            derrière lui, et moins de gens ont l&apos;impression d&apos;avoir été ignorés.
          </li>
          <li>
            <strong>C&apos;est rapide pour les votants.</strong> Ordonner quelques options prend quelques secondes, et
            chacun n&apos;a à se soucier que de ses premiers choix.
          </li>
        </ul>
      </GuideSection>

      <GuideSection heading="Ses limites">
        <p>
          Aucune méthode de vote n&apos;est parfaite, et le second tour instantané a un point faible connu : pour
          décider quelle option éliminer, il ne regarde que les premiers choix. Une option qui est le <em>deuxième</em>{" "}
          choix de presque tout le monde, mais le premier de peu de gens, peut être éliminée tôt alors que tout le
          groupe s&apos;en serait contenté.
        </p>
        <p>
          Il demande aussi plus d&apos;effort quand la liste est longue. Classer soigneusement 15 options est une
          corvée. Pour les longues listes, noter chaque option, ou un simple oui ou non par option, fonctionne souvent
          mieux. Le <Link href={href("/fair-group-decisions")}>guide des décisions de groupe équitables</Link> compare
          les méthodes.
        </p>
      </GuideSection>

      <GuideSection heading="Où il est utilisé">
        <p>
          Le vote par classement ne sert pas qu&apos;à choisir un restaurant. L&apos;Australie l&apos;utilise depuis
          plus d&apos;un siècle pour sa Chambre des représentants, l&apos;Irlande élit ainsi son président, et aux
          États-Unis il sert aux élections dans le Maine et en Alaska et aux primaires de New York. Les Oscars désignent
          le meilleur film avec un bulletin classé depuis 2009.
        </p>
      </GuideSection>

      <GuideSection heading="Organiser un vote par classement entre amis">
        <p>
          Inutile de compter à la main. Sur Pickly, vous ajoutez les options, partagez un seul lien, et chacun les fait
          glisser dans son ordre. La page des résultats fait le second tour instantané au fil des votes et montre chaque
          tour, pour que le groupe voie exactement pourquoi le gagnant a gagné. C&apos;est gratuit jusqu&apos;à 20
          votants, et personne n&apos;a besoin de compte. Voyez{" "}
          <Link href={href("/ranked-choice-poll")}>comment fonctionne un sondage par classement sur Pickly</Link>.
        </p>
      </GuideSection>
    </>
  );
}
