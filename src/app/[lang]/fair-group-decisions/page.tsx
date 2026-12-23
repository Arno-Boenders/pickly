import type { Metadata } from "next";
import Link from "next/link";
import { GuidePage, GuideSection } from "@/components/landing/guide-page";
import { localePath, type Locale } from "@/lib/i18n/config";
import { getLocale, localeAlternates } from "@/lib/i18n/server";

type Method = { name: string; how: string; best: string; watch: string };

const META: Record<
  Locale,
  { title: string; description: string; heading: string; lede: string; cta: string; bestFor: string; watchOut: string; methods: Method[] }
> = {
  en: {
    title: "How to make a fair group decision · Pickly",
    description:
      "A practical guide to deciding as a group: which voting method fits which decision, how to set up the options, and the small habits that stop one loud voice from deciding for everyone.",
    heading: "How to make a fair group decision",
    lede: "Most group decisions aren't hard because people disagree. They're hard because nobody agreed on how to decide. Pick the method first, set up the options well, and the answer usually takes care of itself.",
    cta: "Start a poll",
    bestFor: "Best for",
    watchOut: "Watch out",
    methods: [
      {
        name: "Ranked choice",
        how: "Everyone puts the options in order. The option with the fewest first choices drops out and its votes move to each person's next pick, until one option has a majority.",
        best: "One winner from a short list: a restaurant, a name, a holiday destination.",
        watch: "Ranking more than about eight options gets tiring.",
      },
      {
        name: "Score voting",
        how: "Everyone rates every option, say one to five stars. The highest average wins.",
        best: "Comparing things on their own merits: designs, cottages, gift ideas.",
        watch: "Some people give everything five stars. It still works, but their ratings say less.",
      },
      {
        name: "Pick several (approval voting)",
        how: "Everyone ticks every option they're fine with. The option the most people ticked wins.",
        best: "Finding a date or a time, or anything where “can you make it?” matters more than “do you love it?”.",
        watch: "It shows what people can live with, not what they're excited about.",
      },
      {
        name: "Yes or no per option",
        how: "Options come one at a time, and each person says yes or no. The most yeses wins.",
        best: "Thinning out a long list fast, on a phone.",
        watch: "Like approval voting, a yes is a yes: it doesn't capture how much someone wants it.",
      },
    ],
  },
  nl: {
    title: "Eerlijk beslissen als groep · Pickly",
    description:
      "Een praktische gids om als groep te beslissen: welke stemmethode bij welke beslissing past, hoe je de opties opstelt, en de kleine gewoontes die voorkomen dat één luide stem voor iedereen beslist.",
    heading: "Eerlijk beslissen als groep",
    lede: "De meeste groepsbeslissingen zijn niet moeilijk omdat mensen het oneens zijn. Ze zijn moeilijk omdat niemand afsprak hoe er beslist wordt. Kies eerst de methode, stel de opties goed op, en het antwoord volgt meestal vanzelf.",
    cta: "Begin een poll",
    bestFor: "Handig voor",
    watchOut: "Let op",
    methods: [
      {
        name: "Rangschikken",
        how: "Iedereen zet de opties in volgorde. De optie met de minste eerste keuzes valt af en haar stemmen gaan naar ieders volgende keuze, tot één optie een meerderheid heeft.",
        best: "Eén winnaar uit een korte lijst: een restaurant, een naam, een vakantiebestemming.",
        watch: "Meer dan een achttal opties rangschikken wordt vermoeiend.",
      },
      {
        name: "Score",
        how: "Iedereen geeft elke optie een score, bijvoorbeeld één tot vijf sterren. Het hoogste gemiddelde wint.",
        best: "Dingen elk op hun eigen waarde vergelijken: ontwerpen, vakantiehuisjes, cadeau-ideeën.",
        watch: "Sommige mensen geven alles vijf sterren. Het werkt nog, maar hun scores zeggen minder.",
      },
      {
        name: "Meerdere kiezen (goedkeuringsstemming)",
        how: "Iedereen vinkt elke optie aan die oké is. De optie die de meeste mensen aanvinkten, wint.",
        best: "Een datum of tijdstip vinden, of alles waar “kun je?” belangrijker is dan “vind je het geweldig?”.",
        watch: "Het toont waar mensen mee kunnen leven, niet waar ze enthousiast over zijn.",
      },
      {
        name: "Ja of nee per optie",
        how: "De opties komen één voor één, en iedereen zegt ja of nee. De meeste ja’s winnen.",
        best: "Een lange lijst snel uitdunnen, op een telefoon.",
        watch: "Net als bij meerdere kiezen is een ja een ja: het toont niet hoe graag iemand iets wil.",
      },
    ],
  },
  fr: {
    title: "Prendre une décision de groupe équitable · Pickly",
    description:
      "Un guide pratique pour décider à plusieurs : quelle méthode de vote convient à quelle décision, comment préparer les options, et les petites habitudes qui empêchent une seule voix forte de décider pour tout le monde.",
    heading: "Prendre une décision de groupe équitable",
    lede: "La plupart des décisions de groupe ne sont pas difficiles parce que les gens sont en désaccord. Elles le sont parce que personne n’a convenu de la façon de décider. Choisissez d’abord la méthode, préparez bien les options, et la réponse vient généralement d’elle-même.",
    cta: "Lancer un sondage",
    bestFor: "Idéal pour",
    watchOut: "Attention",
    methods: [
      {
        name: "Vote par classement",
        how: "Chacun classe les options. Celle qui a le moins de premiers choix est éliminée et ses voix passent au choix suivant de chacun, jusqu’à ce qu’une option ait la majorité.",
        best: "Un seul gagnant dans une courte liste : un restaurant, un nom, une destination de vacances.",
        watch: "Classer plus de huit options environ devient fastidieux.",
      },
      {
        name: "Vote par note",
        how: "Chacun note chaque option, par exemple de une à cinq étoiles. La meilleure moyenne l’emporte.",
        best: "Juger chaque chose pour elle-même : designs, gîtes, idées de cadeau.",
        watch: "Certains donnent cinq étoiles à tout. Ça fonctionne encore, mais leurs notes en disent moins.",
      },
      {
        name: "Choix multiple (vote par approbation)",
        how: "Chacun coche toutes les options qui lui conviennent. L’option cochée par le plus de monde gagne.",
        best: "Trouver une date ou une heure, ou tout ce où « es-tu dispo ? » compte plus que « ça te plaît ? ».",
        watch: "Il montre ce que les gens peuvent accepter, pas ce qui les enthousiasme.",
      },
      {
        name: "Oui ou non par option",
        how: "Les options arrivent une à une, et chacun dit oui ou non. Le plus de oui l’emporte.",
        best: "Réduire vite une longue liste, sur un téléphone.",
        watch: "Comme pour le choix multiple, un oui est un oui : il ne dit pas à quel point on y tient.",
      },
    ],
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const meta = META[locale];
  return {
    title: { absolute: meta.title },
    description: meta.description,
    alternates: localeAlternates(locale, "/fair-group-decisions"),
  };
}

export default async function FairGroupDecisionsPage() {
  const locale = await getLocale();
  const meta = META[locale];
  const href = (path: string) => localePath(locale, path);
  const methods = (
    <div className="flex flex-col gap-4">
      {meta.methods.map((m) => (
        <div key={m.name} className="rounded-xl border border-border bg-surface p-5 text-base">
          <h3 className="text-lg font-semibold text-foreground">{m.name}</h3>
          <p className="mt-2">{m.how}</p>
          <dl className="mt-3 grid gap-2 sm:grid-cols-[6.5rem_1fr]">
            <dt className="font-medium text-foreground">{meta.bestFor}</dt>
            <dd>{m.best}</dd>
            <dt className="font-medium text-foreground">{meta.watchOut}</dt>
            <dd>{m.watch}</dd>
          </dl>
        </div>
      ))}
    </div>
  );
  const Body = locale === "nl" ? Dutch : locale === "fr" ? French : English;
  return (
    <GuidePage path="/fair-group-decisions" title={meta.heading} lede={meta.lede} cta={{ label: meta.cta, href: href("/create") }}>
      <Body href={href} methods={methods} />
    </GuidePage>
  );
}

type BodyProps = { href: (path: string) => string; methods: React.ReactNode };

function English({ href, methods }: BodyProps) {
  return (
    <>
      <GuideSection heading="Agree on how you'll decide, before you decide">
        <p>
          The quickest way to an argument is to start voting and then debate whether the vote counts. Settle three
          things up front: <strong>how</strong> people will vote, <strong>when</strong> voting closes, and that the group
          will <strong>go with the result</strong>.
        </p>
        <p>
          Hard limits belong here too. If someone is vegetarian, can&apos;t do Saturdays or has a budget, take the
          options that fail that test off the list before the vote. A vote is for preferences, not for overruling
          someone&apos;s allergy.
        </p>
      </GuideSection>

      <GuideSection heading="Pick a voting method that fits">
        <p>
          A show of hands is fine for two options. With three or more, the method you choose can change the winner.
          These four cover nearly every group decision:
        </p>
        {methods}
        <p>
          If you&apos;re unsure, use ranked choice for picking one thing and approval voting for picking a time. The{" "}
          <Link href={href("/ranked-choice-voting")}>explanation of ranked-choice voting</Link> walks through a count
          round by round.
        </p>
      </GuideSection>

      <GuideSection heading="Set up the options well">
        <ul>
          <li>
            <strong>Keep it to three to seven options.</strong> Two is a coin toss; fifteen means nobody reads past the
            top five.
          </li>
          <li>
            <strong>Let everyone add options before voting starts.</strong> People accept a result more easily when
            their idea was on the list.
          </li>
          <li>
            <strong>Give people what they need to compare.</strong> The address, the price, a link, the time. Nobody
            should have to open five tabs to vote.
          </li>
          <li>
            <strong>Don&apos;t stack the deck.</strong> Three variations of your favourite and one of everyone
            else&apos;s isn&apos;t a fair list, and with a simple vote it can still backfire.
          </li>
        </ul>
      </GuideSection>

      <GuideSection heading="Vote privately, with a deadline">
        <p>
          When people vote in the open, the first few answers anchor everyone else. Someone says &ldquo;pizza!&rdquo; in
          the chat, and three people who&apos;d have picked Thai quietly go along. Private ballots give a more honest
          answer.
        </p>
        <p>
          A deadline matters just as much. Without one, the decision waits for the slowest person, and the group chat
          fills with &ldquo;did everyone vote?&rdquo;. For a dinner, a few hours is plenty; for a trip, give it a few
          days.
        </p>
      </GuideSection>

      <GuideSection heading="Then go with the result">
        <p>
          The point of agreeing on a method is that the result settles it. If a vote ends in a near tie, that&apos;s
          useful too: either option is fine with the group, so pick one and go. Reopening the vote because one person
          lost teaches everyone that votes don&apos;t count.
        </p>
      </GuideSection>

      <GuideSection heading="A quick checklist">
        <ol>
          <li>Remove options that break someone&apos;s hard limits.</li>
          <li>Pick the method: ranked for one winner, approval for dates and times.</li>
          <li>Three to seven options, with the details people need.</li>
          <li>Private votes and a clear closing time.</li>
          <li>Announce the winner, and go.</li>
        </ol>
        <p>
          Pickly does all of this with one link: ranked, score, yes-or-no and pick-several polls, places with
          distances, a closing time, and no way to see who voted for what. It&apos;s free and nobody needs an account.
          For the most common decisions, start from a <Link href={href("/pick-a-restaurant")}>restaurant poll</Link> or a{" "}
          <Link href={href("/find-a-date")}>date poll</Link>.
        </p>
      </GuideSection>
    </>
  );
}

function Dutch({ href, methods }: BodyProps) {
  return (
    <>
      <GuideSection heading="Spreek af hoe je beslist, voor je beslist">
        <p>
          De snelste weg naar ruzie is beginnen met stemmen en daarna discussiëren of de stemming telt. Leg vooraf drie
          dingen vast: <strong>hoe</strong> mensen stemmen, <strong>wanneer</strong> het stemmen sluit, en dat de groep{" "}
          <strong>de uitslag volgt</strong>.
        </p>
        <p>
          Harde grenzen horen hier ook. Is iemand vegetariër, kan iemand niet op zaterdag of is er een budget? Haal de
          opties die daar niet aan voldoen van de lijst voor er gestemd wordt. Een stemming is voor voorkeuren, niet om
          iemands allergie te overrulen.
        </p>
      </GuideSection>

      <GuideSection heading="Kies een stemmethode die past">
        <p>
          Handen opsteken is prima bij twee opties. Vanaf drie kan de methode die je kiest de winnaar veranderen. Deze
          vier dekken bijna elke groepsbeslissing:
        </p>
        {methods}
        <p>
          Twijfel je? Gebruik rangschikken om één ding te kiezen en meerdere kiezen om een tijdstip te vinden. De{" "}
          <Link href={href("/ranked-choice-voting")}>uitleg over stemmen met rangschikking</Link> loopt een telling ronde
          per ronde door.
        </p>
      </GuideSection>

      <GuideSection heading="Stel de opties goed op">
        <ul>
          <li>
            <strong>Hou het bij drie tot zeven opties.</strong> Twee is kop of munt; bij vijftien leest niemand verder
            dan de eerste vijf.
          </li>
          <li>
            <strong>Laat iedereen opties toevoegen voor het stemmen begint.</strong> Mensen aanvaarden een uitslag
            makkelijker als hun idee op de lijst stond.
          </li>
          <li>
            <strong>Geef mensen wat ze nodig hebben om te vergelijken.</strong> Het adres, de prijs, een link, het uur.
            Niemand zou vijf tabbladen moeten openen om te stemmen.
          </li>
          <li>
            <strong>Speel niet vals.</strong> Drie varianten van je eigen favoriet en één van de rest is geen eerlijke
            lijst, en bij een gewone stemming kan dat nog verkeerd uitdraaien ook.
          </li>
        </ul>
      </GuideSection>

      <GuideSection heading="Stem anoniem, met een deadline">
        <p>
          Als mensen openlijk stemmen, sturen de eerste antwoorden de rest. Iemand roept &ldquo;pizza!&rdquo; in de chat,
          en drie mensen die Thais hadden gekozen, gaan stilletjes mee. Anoniem stemmen geeft een eerlijker antwoord.
        </p>
        <p>
          Een deadline is net zo belangrijk. Zonder deadline wacht de beslissing op de traagste, en loopt de groepschat
          vol met &ldquo;heeft iedereen gestemd?&rdquo;. Voor een etentje zijn een paar uur genoeg; voor een reis geef je
          het een paar dagen.
        </p>
      </GuideSection>

      <GuideSection heading="Volg dan de uitslag">
        <p>
          Het hele punt van een methode afspreken is dat de uitslag de knoop doorhakt. Eindigt een stemming bijna
          gelijk, dan is dat ook nuttig: beide opties zijn oké voor de groep, dus kies er een en ga. De stemming
          heropenen omdat één persoon verloor, leert iedereen dat stemmen niet telt.
        </p>
      </GuideSection>

      <GuideSection heading="Een snelle checklist">
        <ol>
          <li>Haal opties weg die tegen iemands harde grenzen ingaan.</li>
          <li>Kies de methode: rangschikken voor één winnaar, meerdere kiezen voor datums en tijden.</li>
          <li>Drie tot zeven opties, met de details die mensen nodig hebben.</li>
          <li>Anoniem stemmen en een duidelijke sluitingstijd.</li>
          <li>Maak de winnaar bekend, en ga.</li>
        </ol>
        <p>
          Pickly doet dit allemaal met één link: polls met rangschikken, score, ja of nee en meerdere kiezen, plaatsen
          met afstanden, een sluitingstijd, en geen manier om te zien wie wat stemde. Het is gratis en niemand heeft een
          account nodig. Voor de meest gewone beslissingen begin je met een{" "}
          <Link href={href("/pick-a-restaurant")}>restaurantpoll</Link> of een{" "}
          <Link href={href("/find-a-date")}>datumpoll</Link>.
        </p>
      </GuideSection>
    </>
  );
}

function French({ href, methods }: BodyProps) {
  return (
    <>
      <GuideSection heading="Convenez de la façon de décider, avant de décider">
        <p>
          Le moyen le plus rapide de se disputer est de commencer à voter, puis de débattre pour savoir si le vote
          compte. Fixez trois choses d&apos;avance : <strong>comment</strong> on vote, <strong>quand</strong> le vote
          se termine, et que le groupe <strong>suivra le résultat</strong>.
        </p>
        <p>
          Les contraintes fermes ont leur place ici aussi. Si quelqu&apos;un est végétarien, n&apos;est jamais libre le
          samedi ou a un budget, retirez de la liste les options qui ne passent pas ce test avant le vote. Un vote sert à
          exprimer des préférences, pas à passer outre une allergie.
        </p>
      </GuideSection>

      <GuideSection heading="Choisissez une méthode de vote adaptée">
        <p>
          Un vote à main levée suffit pour deux options. À partir de trois, la méthode choisie peut changer le
          gagnant. Ces quatre-là couvrent presque toutes les décisions de groupe :
        </p>
        {methods}
        <p>
          En cas de doute, utilisez le classement pour choisir une chose et le choix multiple pour trouver une heure.{" "}
          <Link href={href("/ranked-choice-voting")}>L&apos;explication du vote par classement</Link> déroule un décompte
          tour par tour.
        </p>
      </GuideSection>

      <GuideSection heading="Préparez bien les options">
        <ul>
          <li>
            <strong>Tenez-vous-en à trois à sept options.</strong> À deux, c&apos;est pile ou face ; à quinze,
            personne ne lit au-delà des cinq premières.
          </li>
          <li>
            <strong>Laissez chacun ajouter des options avant le vote.</strong> On accepte plus facilement un résultat
            quand son idée figurait sur la liste.
          </li>
          <li>
            <strong>Donnez de quoi comparer.</strong> L&apos;adresse, le prix, un lien, l&apos;heure. Personne ne
            devrait ouvrir cinq onglets pour voter.
          </li>
          <li>
            <strong>Ne truquez pas la liste.</strong> Trois variantes de votre favori et une seule de celui des autres,
            ce n&apos;est pas une liste équitable, et avec un vote simple, ça peut même se retourner contre vous.
          </li>
        </ul>
      </GuideSection>

      <GuideSection heading="Votez en privé, avec une échéance">
        <p>
          Quand on vote à découvert, les premières réponses influencent tout le monde. Quelqu&apos;un écrit
          &laquo;&nbsp;pizza&nbsp;!&nbsp;&raquo; dans la conversation, et trois personnes qui auraient choisi le thaï
          suivent sans rien dire. Un vote privé donne une réponse plus honnête.
        </p>
        <p>
          Une échéance compte tout autant. Sans elle, la décision attend le plus lent, et la conversation se remplit de
          &laquo;&nbsp;tout le monde a voté&nbsp;?&nbsp;&raquo;. Pour un dîner, quelques heures suffisent ; pour un
          voyage, comptez quelques jours.
        </p>
      </GuideSection>

      <GuideSection heading="Puis suivez le résultat">
        <p>
          L&apos;intérêt de s&apos;accorder sur une méthode, c&apos;est que le résultat tranche. Si un vote se termine
          presque à égalité, c&apos;est utile aussi : les deux options conviennent au groupe, alors choisissez-en une
          et allez-y. Rouvrir le vote parce qu&apos;une personne a perdu apprend à tout le monde que les votes ne
          comptent pas.
        </p>
      </GuideSection>

      <GuideSection heading="Une liste rapide">
        <ol>
          <li>Retirez les options qui heurtent les contraintes fermes de quelqu&apos;un.</li>
          <li>Choisissez la méthode : classement pour un seul gagnant, choix multiple pour les dates et heures.</li>
          <li>Trois à sept options, avec les détails utiles.</li>
          <li>Des votes privés et une heure de clôture claire.</li>
          <li>Annoncez le gagnant, et c&apos;est parti.</li>
        </ol>
        <p>
          Pickly fait tout cela avec un seul lien : sondages par classement, par note, oui ou non et choix multiple,
          lieux avec distances, heure de clôture, et aucun moyen de voir qui a voté quoi. C&apos;est gratuit et
          personne n&apos;a besoin de compte. Pour les décisions les plus courantes, partez d&apos;un{" "}
          <Link href={href("/pick-a-restaurant")}>sondage de restaurants</Link> ou d&apos;un{" "}
          <Link href={href("/find-a-date")}>sondage de dates</Link>.
        </p>
      </GuideSection>
    </>
  );
}
