import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { GuidePage, GuideSection } from "@/components/landing/guide-page";
import { CopySnippet } from "@/components/landing/copy-snippet";
import { canonicalOrigin } from "@/lib/site-url";
import { localePath, type Locale } from "@/lib/i18n/config";
import { rich } from "@/lib/i18n/rich";
import { getLocale, localeAlternates } from "@/lib/i18n/server";

// English labels for analytics: urlLabel and codeLabel name the copy buttons
// in the events, so they stay the same in every language.
// Claude's and ChatGPT's own menu names (Customize, Connectors…) stay in
// English: that is how their apps show them.
const TEXT = {
  en: {
    metaTitle: "Use Pickly in Claude: make group polls from a chat · Pickly",
    description:
      "Add Pickly as a connector in Claude and ask it to set up a poll. You get a link to share with the group, and Claude can check the results later. Free, no account needed.",
    title: "Use Pickly in Claude",
    lede: "Ask Claude to set up a poll and get a link to share with your group, without leaving the chat. Later, ask how the vote is going. It's free, and nobody needs an account.",
    cta: "Or make a poll here",
    addHeading: "Add Pickly to Claude",
    addStep1: "In Claude, on the web or in the desktop app, open <b>Customize</b>, then <b>Connectors</b>.",
    addStep2: "Choose <b>Add custom connector</b>, name it Pickly, and paste this URL:",
    urlLabel: "connector URL",
    done: "Save it, and you’re done. There’s nothing to sign in to. In a new chat, ask for a poll and Claude will use Pickly.",
    trouble: "Claude says it couldn’t check the server, or asks about signing in? <a>See the questions below</a>.",
    codeHeading: "In Claude Code",
    codeIntro: "Run this in your terminal:",
    codeLabel: "Claude Code command",
    othersHeading: "ChatGPT and other AI assistants",
    othersMcp:
      "Pickly is an MCP server, the open standard Claude uses for connectors. Any assistant that can connect to a remote MCP server can use the same URL.",
    othersChatgpt:
      "In ChatGPT, open <b>Plugins</b>, choose <b>+</b> and then <b>Add custom MCP server</b>, and enter the URL above as a public endpoint with no authentication. In a chat, type <b>@</b> and pick Pickly.",
    askHeading: "Things to ask",
    asks: [
      "Make a poll for Friday dinner: Thai, pizza or sushi. Close it tomorrow at noon.",
      "Which of the next three Saturdays can everyone make? Set up a poll.",
      "Let the team rank these five names for the project.",
      "Make it open Friday at 9 and let people add their own ideas.",
      "How’s the dinner poll going? Any suggestions to approve?",
      "Close the dinner poll, we’ve waited long enough.",
    ],
    canHeading: "What Claude can do with Pickly",
    can: [
      "<b>Make a poll</b> with names, dates, times or places as options, and any voting style: pick several, ranked, score, swipe, or who can make it. It can open later, stay open until you close it, have a password, let voters suggest options, show who voted what (with the names of the people who can vote), and email you the results.",
      "<b>Check the results</b> of a poll from its link: who’s ahead, by how much, and whether voting has closed.",
      "<b>Approve or turn down suggestions</b>, <b>add people who ask to vote</b> and <b>close the poll</b>, for polls made in that chat.",
    ],
    manage:
      "Claude also gets a <b>manage link</b> for each poll it makes. Open it once, confirm, and your browser can edit the poll, review suggestions and close it, the same as a poll you made on Pickly. Sign in afterwards and it moves to My polls. Keep that link to yourself: anyone who has it can manage the poll. Pictures as options still need <link>the poll form</link>.",
    questionsHeading: "Questions",
    faq: [
      {
        q: "Claude says it “Couldn’t check the server” or that the server asked for sign-in.",
        a: "Check that the URL is exactly the one above, then remove the connector and add it again. If the warning stays, choose <b>Continue anyway</b>: Pickly works without signing in.",
      },
      {
        q: "Claude asks how to sign in. What do I pick?",
        a: "Nothing to sign in to: choose no authentication (or None) wherever it asks, and keep the URL as it is.",
      },
      {
        q: "It asks for an OAuth client ID, client secret, API key or token.",
        a: "Leave all of them empty. Pickly doesn’t use any, so there’s nothing to fill in.",
      },
      {
        q: "I added it, but Claude doesn’t use Pickly.",
        a: "Start a new chat and check that Pickly is turned on under the <b>+</b> menu, in <b>Connectors</b>. Asking “make a poll with Pickly” helps too.",
      },
      {
        q: "Does it cost anything, or do my voters need Claude?",
        a: "No. The connector is free, and people vote from the link in any browser, without an account.",
      },
    ],
    privacyHeading: "Privacy",
    privacy:
      "Claude sends Pickly only what the poll needs: the question, the options, its settings and, if you ask for the results by email, your email address. Pickly never sees the rest of your chat. Anyone with the poll’s link can see it, the same as any other poll. The <link>privacy policy</link> has the details.",
  },
  nl: {
    metaTitle: "Pickly in Claude: groepspolls maken vanuit een chat · Pickly",
    description:
      "Voeg Pickly toe als connector in Claude en vraag om een poll. Je krijgt een link om met de groep te delen, en Claude kan later de resultaten bekijken. Gratis, zonder account.",
    title: "Pickly gebruiken in Claude",
    lede: "Vraag Claude om een poll en krijg een link om met je groep te delen, zonder de chat te verlaten. Vraag later hoe de stemming loopt. Het is gratis, en niemand heeft een account nodig.",
    cta: "Of maak hier een poll",
    addHeading: "Pickly toevoegen aan Claude",
    addStep1: "Open in Claude, op het web of in de desktop-app, <b>Customize</b> en dan <b>Connectors</b>.",
    addStep2: "Kies <b>Add custom connector</b>, noem hem Pickly en plak deze URL:",
    done: "Sla hem op en je bent klaar. Je hoeft je nergens aan te melden. Vraag in een nieuwe chat om een poll, en Claude gebruikt Pickly.",
    trouble: "Zegt Claude dat de server niet gecontroleerd kon worden, of vraagt het naar aanmelden? <a>Bekijk de vragen hieronder</a>.",
    codeHeading: "In Claude Code",
    codeIntro: "Voer dit uit in je terminal:",
    othersHeading: "ChatGPT en andere AI-assistenten",
    othersMcp:
      "Pickly is een MCP-server, de open standaard die Claude voor connectors gebruikt. Elke assistent die met een externe MCP-server kan verbinden, kan dezelfde URL gebruiken.",
    othersChatgpt:
      "Open in ChatGPT <b>Plugins</b>, kies <b>+</b> en dan <b>Add custom MCP server</b>, en vul de URL hierboven in als publiek endpoint zonder authenticatie. Typ in een chat <b>@</b> en kies Pickly.",
    askHeading: "Wat je kunt vragen",
    asks: [
      "Maak een poll voor vrijdagavond: Thais, pizza of sushi. Sluit hem morgen om 12 uur.",
      "Welke van de volgende drie zaterdagen kan iedereen? Maak een poll.",
      "Laat het team deze vijf namen voor het project rangschikken.",
      "Laat hem vrijdag om 9 uur openen en laat mensen eigen ideeën toevoegen.",
      "Hoe staat de etenspoll ervoor? Zijn er voorstellen om goed te keuren?",
      "Sluit de etenspoll, we hebben lang genoeg gewacht.",
    ],
    canHeading: "Wat Claude met Pickly kan",
    can: [
      "<b>Een poll maken</b> met namen, datums, tijden of plaatsen als opties, en elke manier van stemmen: meerdere kiezen, rangschikken, score, swipen of wie kan er. Hij kan later openen, open blijven tot je hem sluit, een wachtwoord hebben, stemmers opties laten voorstellen, tonen wie wat stemde (met de namen van wie mag stemmen), en je de resultaten mailen.",
      "<b>De resultaten bekijken</b> van een poll via de link: wie voorstaat, met hoeveel, en of het stemmen gesloten is.",
      "<b>Voorstellen goedkeuren of afwijzen</b>, <b>mensen toevoegen die willen stemmen</b> en <b>de poll sluiten</b>, voor polls die in die chat gemaakt zijn.",
    ],
    manage:
      "Claude krijgt ook een <b>beheerlink</b> voor elke poll die hij maakt. Open die één keer, bevestig, en je browser kan de poll aanpassen, voorstellen beoordelen en hem sluiten, net als bij een poll die je op Pickly maakte. Meld je daarna aan en hij komt bij Mijn polls. Houd die link voor jezelf: wie hem heeft, kan de poll beheren. Voor afbeeldingen als opties heb je nog altijd <link>het formulier</link> nodig.",
    questionsHeading: "Vragen",
    faq: [
      {
        q: "Claude zegt “Couldn’t check the server” of dat de server om aanmelden vroeg.",
        a: "Controleer of de URL precies die van hierboven is, verwijder de connector en voeg hem opnieuw toe. Blijft de waarschuwing, kies dan <b>Continue anyway</b>: Pickly werkt zonder aanmelden.",
      },
      {
        q: "Claude vraagt hoe ik me aanmeld. Wat kies ik?",
        a: "Er is niets om je bij aan te melden: kies geen authenticatie (of None) waar het gevraagd wordt, en laat de URL zoals hij is.",
      },
      {
        q: "Er wordt gevraagd naar een OAuth client ID, client secret, API-sleutel of token.",
        a: "Laat ze allemaal leeg. Pickly gebruikt er geen, dus er valt niets in te vullen.",
      },
      {
        q: "Ik heb hem toegevoegd, maar Claude gebruikt Pickly niet.",
        a: "Begin een nieuwe chat en controleer of Pickly aanstaat onder het <b>+</b>-menu, bij <b>Connectors</b>. Vragen om “maak een poll met Pickly” helpt ook.",
      },
      {
        q: "Kost het iets, of hebben mijn stemmers Claude nodig?",
        a: "Nee. De connector is gratis, en mensen stemmen via de link in elke browser, zonder account.",
      },
    ],
    privacyHeading: "Privacy",
    privacy:
      "Claude stuurt Pickly alleen wat de poll nodig heeft: de vraag, de opties, de instellingen en, als je de resultaten per e-mail wilt, je e-mailadres. Pickly ziet de rest van je chat nooit. Iedereen met de link van de poll kan hem zien, net als elke andere poll. Het <link>privacybeleid</link> vertelt je alles.",
  },
  fr: {
    metaTitle: "Pickly dans Claude : créer des sondages de groupe depuis une conversation · Pickly",
    description:
      "Ajoutez Pickly comme connecteur dans Claude et demandez-lui un sondage. Vous recevez un lien à partager avec le groupe, et Claude peut consulter les résultats plus tard. Gratuit, sans compte.",
    title: "Utiliser Pickly dans Claude",
    lede: "Demandez à Claude de créer un sondage et recevez un lien à partager avec votre groupe, sans quitter la conversation. Plus tard, demandez où en est le vote. C’est gratuit, et personne n’a besoin de compte.",
    cta: "Ou créez un sondage ici",
    addHeading: "Ajouter Pickly à Claude",
    addStep1: "Dans Claude, sur le web ou dans l’application de bureau, ouvrez <b>Customize</b>, puis <b>Connectors</b>.",
    addStep2: "Choisissez <b>Add custom connector</b>, nommez-le Pickly, et collez cette URL :",
    done: "Enregistrez, et c’est fait. Il n’y a pas de connexion à faire. Dans une nouvelle conversation, demandez un sondage et Claude utilisera Pickly.",
    trouble: "Claude dit qu’il n’a pas pu vérifier le serveur, ou demande une connexion ? <a>Voir les questions ci-dessous</a>.",
    codeHeading: "Dans Claude Code",
    codeIntro: "Lancez ceci dans votre terminal :",
    othersHeading: "ChatGPT et les autres assistants IA",
    othersMcp:
      "Pickly est un serveur MCP, la norme ouverte que Claude utilise pour les connecteurs. Tout assistant capable de se connecter à un serveur MCP distant peut utiliser la même URL.",
    othersChatgpt:
      "Dans ChatGPT, ouvrez <b>Plugins</b>, choisissez <b>+</b> puis <b>Add custom MCP server</b>, et saisissez l’URL ci-dessus comme point d’accès public sans authentification. Dans une conversation, tapez <b>@</b> et choisissez Pickly.",
    askHeading: "Exemples de demandes",
    asks: [
      "Fais un sondage pour le dîner de vendredi : thaï, pizza ou sushi. Clôture-le demain à midi.",
      "Lequel des trois prochains samedis convient à tout le monde ? Crée un sondage.",
      "Fais classer ces cinq noms de projet par l’équipe.",
      "Fais-le ouvrir vendredi à 9 h et laisse les gens ajouter leurs idées.",
      "Où en est le sondage du dîner ? Des propositions à approuver ?",
      "Clôture le sondage du dîner, on a assez attendu.",
    ],
    canHeading: "Ce que Claude peut faire avec Pickly",
    can: [
      "<b>Créer un sondage</b> avec des noms, des dates, des heures ou des lieux comme options, et toute façon de voter : choix multiple, classement, note, swipe ou qui est dispo. Il peut ouvrir plus tard, rester ouvert jusqu’à ce que vous le clôturiez, avoir un mot de passe, laisser les votants proposer des options, afficher qui a voté quoi (avec les noms des personnes qui peuvent voter), et vous envoyer les résultats par e-mail.",
      "<b>Consulter les résultats</b> d’un sondage à partir de son lien : qui est en tête, avec quelle avance, et si le vote est clôturé.",
      "<b>Approuver ou refuser des propositions</b>, <b>ajouter les personnes qui demandent à voter</b> et <b>clôturer le sondage</b>, pour les sondages créés dans cette conversation.",
    ],
    manage:
      "Claude reçoit aussi un <b>lien de gestion</b> pour chaque sondage qu’il crée. Ouvrez-le une fois, confirmez, et votre navigateur peut modifier le sondage, examiner les propositions et le clôturer, comme pour un sondage créé sur Pickly. Connectez-vous ensuite et il rejoint Mes sondages. Gardez ce lien pour vous : quiconque l’a peut gérer le sondage. Les images comme options demandent toujours <link>le formulaire</link>.",
    questionsHeading: "Questions",
    faq: [
      {
        q: "Claude affiche « Couldn’t check the server » ou indique que le serveur demande une connexion.",
        a: "Vérifiez que l’URL est exactement celle ci-dessus, puis supprimez le connecteur et ajoutez-le à nouveau. Si l’avertissement persiste, choisissez <b>Continue anyway</b> : Pickly fonctionne sans connexion.",
      },
      {
        q: "Claude demande comment se connecter. Que choisir ?",
        a: "Il n’y a rien à connecter : choisissez aucune authentification (ou None) partout où c’est demandé, et gardez l’URL telle quelle.",
      },
      {
        q: "On me demande un OAuth client ID, un client secret, une clé API ou un jeton.",
        a: "Laissez tout vide. Pickly n’en utilise aucun, il n’y a donc rien à remplir.",
      },
      {
        q: "Je l’ai ajouté, mais Claude n’utilise pas Pickly.",
        a: "Ouvrez une nouvelle conversation et vérifiez que Pickly est activé dans le menu <b>+</b>, sous <b>Connectors</b>. Demander « fais un sondage avec Pickly » aide aussi.",
      },
      {
        q: "Est-ce payant, ou mes votants ont-ils besoin de Claude ?",
        a: "Non. Le connecteur est gratuit, et chacun vote depuis le lien dans n’importe quel navigateur, sans compte.",
      },
    ],
    privacyHeading: "Confidentialité",
    privacy:
      "Claude n’envoie à Pickly que ce dont le sondage a besoin : la question, les options, les réglages et, si vous voulez les résultats par e-mail, votre adresse. Pickly ne voit jamais le reste de votre conversation. Toute personne qui a le lien du sondage peut le voir, comme n’importe quel autre sondage. La <link>politique de confidentialité</link> donne tous les détails.",
  },
} satisfies Record<Locale, unknown>;

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = TEXT[locale];
  return { title: { absolute: t.metaTitle }, description: t.description, alternates: localeAlternates(locale, "/claude") };
}

export default async function ClaudePage() {
  const locale = await getLocale();
  const t = TEXT[locale];
  const serverUrl = `${canonicalOrigin()}/mcp`;
  const tags = {
    b: (text: ReactNode) => <strong>{text}</strong>,
    a: (text: ReactNode) => <a href="#questions">{text}</a>,
    link: (text: ReactNode) => <Link href={localePath(locale, "/privacy")}>{text}</Link>,
  };
  const formLink = { ...tags, link: (text: ReactNode) => <Link href={localePath(locale, "/create")}>{text}</Link> };

  return (
    <GuidePage path="/claude" title={t.title} lede={t.lede} cta={{ label: t.cta, href: localePath(locale, "/create") }}>
      <GuideSection heading={t.addHeading}>
        <ol>
          <li>{rich(t.addStep1, tags)}</li>
          <li>{rich(t.addStep2, tags)}</li>
        </ol>
        <CopySnippet text={serverUrl} label={TEXT.en.urlLabel} />
        <p>{t.done}</p>
        <p>{rich(t.trouble, tags)}</p>
      </GuideSection>

      <GuideSection heading={t.codeHeading}>
        <p>{t.codeIntro}</p>
        <CopySnippet text={`claude mcp add --transport http pickly ${serverUrl}`} label={TEXT.en.codeLabel} />
      </GuideSection>

      <GuideSection heading={t.othersHeading}>
        <p>{t.othersMcp}</p>
        <p>{rich(t.othersChatgpt, tags)}</p>
      </GuideSection>

      <GuideSection heading={t.askHeading}>
        <ul>
          {t.asks.map((ask) => (
            <li key={ask}>&ldquo;{ask}&rdquo;</li>
          ))}
        </ul>
      </GuideSection>

      <GuideSection heading={t.canHeading}>
        <ul>
          {t.can.map((item) => (
            <li key={item}>{rich(item, tags)}</li>
          ))}
        </ul>
        <p>{rich(t.manage, formLink)}</p>
      </GuideSection>

      <GuideSection heading={t.questionsHeading} id="questions">
        <dl className="flex flex-col divide-y divide-border border-y border-border">
          {t.faq.map((item) => (
            <div key={item.q} className="py-5">
              <dt className="font-semibold text-foreground">{item.q}</dt>
              <dd className="mt-2">{rich(item.a, tags)}</dd>
            </div>
          ))}
        </dl>
      </GuideSection>

      <GuideSection heading={t.privacyHeading}>
        <p>{rich(t.privacy, tags)}</p>
      </GuideSection>
    </GuidePage>
  );
}
