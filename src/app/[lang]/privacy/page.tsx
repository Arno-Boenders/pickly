import type { Metadata } from "next";
import Link from "next/link";
import { GuideSection } from "@/components/landing/guide-page";
import { localePath, type Locale } from "@/lib/i18n/config";
import { getLocale, localeAlternates } from "@/lib/i18n/server";

const META: Record<Locale, { title: string; description: string; lede: string; updated: string }> = {
  en: {
    title: "Privacy policy",
    description:
      "What Pickly stores when you make or vote in a poll, which services help run it, how long data is kept and how to have it removed.",
    lede: "Pickly keeps as little about you as it can. There are no ads, no third-party analytics and no tracking cookies. This page says what is stored, why, and who helps run the site.",
    updated: "Last updated 17 November 2026",
  },
  nl: {
    title: "Privacybeleid",
    description:
      "Wat Pickly bewaart als je een poll maakt of stemt, welke diensten helpen om het te laten draaien, hoelang gegevens bewaard worden en hoe je ze laat wissen.",
    lede: "Pickly bewaart zo weinig mogelijk over jou. Er zijn geen advertenties, geen analytics van derden en geen trackingcookies. Deze pagina vertelt wat er bewaard wordt, waarom, en wie helpt de site te laten draaien.",
    updated: "Laatst bijgewerkt op 17 november 2026",
  },
  fr: {
    title: "Politique de confidentialité",
    description:
      "Ce que Pickly conserve quand vous créez un sondage ou votez, quels services l’aident à fonctionner, combien de temps les données sont gardées et comment les faire effacer.",
    lede: "Pickly conserve le moins possible à votre sujet. Pas de publicité, pas d’outils d’analyse tiers ni de cookies de suivi. Cette page explique ce qui est conservé, pourquoi, et qui aide à faire fonctionner le site.",
    updated: "Dernière mise à jour : 17 novembre 2026",
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const meta = META[locale];
  return { title: meta.title, description: meta.description, alternates: localeAlternates(locale, "/privacy") };
}

export default async function PrivacyPage() {
  const locale = await getLocale();
  const meta = META[locale];
  const href = (path: string) => localePath(locale, path);
  const Body = locale === "nl" ? Dutch : locale === "fr" ? French : English;
  return (
    <main className="flex-1">
      <article className="stagger mx-auto w-full max-w-2xl px-4 pt-14 pb-20 sm:px-6 md:pt-20">
        <h1 className="text-[clamp(2.25rem,5vw,3.5rem)] leading-[1.05] font-bold tracking-[-0.035em]">{meta.title}</h1>
        <p className="mt-6 text-xl leading-relaxed text-muted-foreground">{meta.lede}</p>
        <p className="mt-3 text-sm text-muted-foreground">{meta.updated}</p>
        <div className="mt-12 flex flex-col gap-12">
          <Body href={href} />
        </div>
      </article>
    </main>
  );
}

type BodyProps = { href: (path: string) => string };

function English({ href }: BodyProps) {
  return (
    <>
      <GuideSection heading="Who runs Pickly">
        <p>
          Pickly ([your domain]) is a small independent project run by [operator name and country], who is responsible for
          the data described here. For questions or requests about your data, use the{" "}
          <Link href={href("/contact")}>contact form</Link>.
        </p>
      </GuideSection>

      <GuideSection heading="What we store">
        <ul>
          <li>
            <strong>Polls.</strong> The question, options, pictures and settings you enter. Anyone with a poll&apos;s
            link can see it, so don&apos;t put anything private in a poll.
          </li>
          <li>
            <strong>Votes.</strong> Your ballot, stored under a random code, not your name or IP address. The code comes
            from a cookie in your browser, or from your account if you&apos;re signed in, so you can change your vote
            later.
          </li>
          <li>
            <strong>Names on polls that show who voted.</strong> A poll&apos;s creator can choose to show who voted what.
            Then the creator lists the voters&apos; names, each voter picks theirs, and anyone with the link sees each
            name next to that person&apos;s answers. If you ask to be added to such a poll, we store the name you type,
            for the creator to accept or decline. These names stay with the poll, like its options.
          </li>
          <li>
            <strong>Accounts.</strong> Your email address and a scrambled (hashed) version of your password. While
            you&apos;re signed in, we keep your session along with the IP address and browser it was started from, to
            keep your account safe. If you sign in with Google, we get your name, email address and profile picture
            from Google, and keep its sign-in tokens encrypted. We don&apos;t use those tokens to read anything else from
            your account.
          </li>
          <li>
            <strong>Email addresses for results.</strong> If you ask for an email when a poll closes, your address is
            used for that one email and deleted once it&apos;s sent. The first time, we email you a link to confirm
            it&apos;s yours; after that we keep a scrambled (hashed) version so you needn&apos;t confirm again.{" "}
            <Link href="/forget-email" className="underline underline-offset-4">
              Remove it
            </Link>{" "}
            any time (we email you a link to check it&apos;s you).
          </li>
          <li>
            <strong>Invited voters.</strong> When a poll&apos;s creator invites you by email, we store your address with
            that poll to send the invite and up to two reminders, and note whether you&apos;ve voted (not how). Replies go
            to the creator. These addresses are deleted once the poll closes. If you unsubscribe, we forget your invites
            and keep only a scrambled (hashed) version of your address, so we never email you an invite again.
          </li>
          <li>
            <strong>Your language.</strong> The language of a poll&apos;s creator is stored with the poll, and the
            language you used when asking for results with that request, so the emails come in it.
          </li>
          <li>
            <strong>Reports and messages.</strong> What you write when you report a poll or use the contact form, plus
            the email address you give us to reply to.
          </li>
          <li>
            <strong>IP addresses.</strong> Used briefly to stop abuse, like too many polls or uploads from one
            connection. These counters expire within an hour.
          </li>
        </ul>
      </GuideSection>

      <GuideSection heading="Pictures">
        <p>
          Pictures you add to a poll are stored with the poll and anyone with the link can see them. Before a picture is
          saved, it is sent to OpenAI&apos;s moderation service to check it for unsafe content, such as nudity or
          violence. OpenAI only checks the picture; according to its terms for this service, it doesn&apos;t use it to
          train its models. Uploaded pictures that never end up in a poll are deleted after a day.
        </p>
      </GuideSection>

      <GuideSection heading="Your location">
        <p>
          If you tap &ldquo;use my location&rdquo; to see how far away places are, your location stays in your browser
          and is used to work out the distances there. When you search for places, what you type (and the area
          you&apos;re searching near) is sent through our server to the map services below. We don&apos;t store it.
        </p>
      </GuideSection>

      <GuideSection heading="AI assistants">
        <p>
          If you add Pickly to Claude or another AI assistant, the assistant sends Pickly only what a poll needs: the
          question, the options and its settings, or the link of a poll you ask about. If you ask for the results by
          email, it also sends your email address, which is deleted after that email, as for any poll. Pickly never
          receives the rest of your conversation. Polls made this way are stored like any other poll and aren&apos;t
          linked to an account until you open their manage link and sign in. What you write in the chat is handled by
          the assistant&apos;s provider under its own privacy policy.
        </p>
        <p>
          To see how Pickly is used this way, we count which assistant connected (the name it gives, like Claude or
          ChatGPT), which action it used and whether that worked, but not what it sent.
        </p>
      </GuideSection>

      <GuideSection heading="Usage counts">
        <p>
          To see which pages and templates people use, Pickly counts page views, clicks on links and buttons, and when a
          poll is created or a vote is cast. It also counts when a map is shown or a place search or map tap is made, how
          many results came back, and how many places in a new poll were picked from search or the map rather than typed
          in. It&apos;s stored in our own database and nobody else gets it. Each count keeps the page, what was clicked,
          the site that linked here, the kind of device and the country, but never your address, your name, what you
          typed in a poll or a search, or where on the map you looked. If you&apos;re signed in, it&apos;s linked to your
          account, which also shows us how much Pickly is used with and without an account. That link is removed when
          you delete your account.
        </p>
        <p>
          To count unique visitors, your connection and browser are scrambled into a code that changes every day, so it
          can&apos;t be traced back to you or follow you from one day to the next. No cookie is used for this. Counts
          are deleted after about 13 months.
        </p>
      </GuideSection>

      <GuideSection heading="Cookies">
        <ul>
          <li>
            <strong>pickly_voter</strong> remembers your votes in this browser, for a year.
          </li>
          <li>
            <strong>A session cookie</strong> keeps you signed in, for up to 30 days.
          </li>
          <li>
            <strong>pickly_unlocked</strong> remembers which password-protected polls you opened, for 30 days, so you
            type each password only once.
          </li>
          <li>
            <strong>pickly_lang</strong> remembers the language you picked, for a year.
          </li>
          <li>Your light or dark mode choice is kept in your browser&apos;s storage.</li>
        </ul>
        <p>
          These are needed for the site to work, so there&apos;s no cookie banner. We don&apos;t use advertising or
          analytics cookies.
        </p>
      </GuideSection>

      <GuideSection heading="Services that help run Pickly">
        <ul>
          <li>
            <strong>Cloudflare</strong> hosts the site, stores pictures and sends account, invite and results emails. It
            holds usage counts for up to a day before they move to our database, and runs Turnstile, the bot check on
            the contact form. Our emails load their fonts from Google Fonts when you open them.
          </li>
          <li>
            <strong>Neon</strong> hosts the database, in Frankfurt (EU).
          </li>
          <li>
            <strong>Upstash</strong> keeps the short-lived counters that stop abuse.
          </li>
          <li>
            <strong>OpenAI</strong> checks uploaded pictures for unsafe content.
          </li>
          <li>
            <strong>Google</strong> confirms who you are, only if you choose to sign in with it.
          </li>
          <li>
            <strong>Photon, Overpass and OpenFreeMap</strong> (built on OpenStreetMap) power place search and maps. Map
            images load straight from OpenFreeMap, so it sees your IP address. Place names also come from Overture Maps,
            which we keep a copy of, so searching them shares nothing.
          </li>
        </ul>
        <p>
          Some of these services are based in the United States. Where data leaves the EU, it&apos;s covered by the
          safeguards those services offer, such as the EU&apos;s standard contractual clauses.
        </p>
      </GuideSection>

      <GuideSection heading="How long we keep it">
        <p>
          Polls and their votes stay until their creator deletes them from &ldquo;My polls&rdquo;. Polls made without an
          account can be removed on request. Accounts stay until you ask us to delete yours. We delete the polls you made
          along with it, unless you&apos;d like them kept.
        </p>
      </GuideSection>

      <GuideSection heading="Your rights">
        <p>
          You can ask to see the data we have about you, to correct it, to have it deleted, or to have it sent to you,
          and you can object to how we use it. Send a request through the <Link href={href("/contact")}>contact form</Link>{" "}
          and you&apos;ll get an answer within a month. If you&apos;re not happy with how we handle it, you can complain
          to the Belgian Data Protection Authority (Gegevensbeschermingsautoriteit / Autorité de protection des
          données).
        </p>
      </GuideSection>
    </>
  );
}

function Dutch({ href }: BodyProps) {
  return (
    <>
      <GuideSection heading="Wie Pickly beheert">
        <p>
          Pickly ([jouw domein]) is een klein, onafhankelijk project van [naam en land van de beheerder], die verantwoordelijk
          is voor de gegevens die hier beschreven staan. Voor vragen of verzoeken over je gegevens gebruik je het{" "}
          <Link href={href("/contact")}>contactformulier</Link>.
        </p>
      </GuideSection>

      <GuideSection heading="Wat we bewaren">
        <ul>
          <li>
            <strong>Polls.</strong> De vraag, de opties, de afbeeldingen en de instellingen die je invult. Iedereen met
            de link van een poll kan hem zien, dus zet niets privé in een poll.
          </li>
          <li>
            <strong>Stemmen.</strong> Je stem, bewaard onder een willekeurige code, niet onder je naam of IP-adres. De
            code komt uit een cookie in je browser, of uit je account als je aangemeld bent, zodat je je stem later kunt
            aanpassen.
          </li>
          <li>
            <strong>Namen bij polls die tonen wie stemde.</strong> Wie een poll maakt, kan kiezen om te tonen wie wat
            stemde. Dan zet de maker de namen van de stemmers op een lijst, kiest elke stemmer zijn naam, en ziet
            iedereen met de link elke naam naast de antwoorden van die persoon. Vraag je om aan zo&apos;n poll toegevoegd
            te worden, dan bewaren we de naam die je typt, zodat de maker die kan aanvaarden of weigeren. Die namen
            blijven bij de poll, net als de opties.
          </li>
          <li>
            <strong>Accounts.</strong> Je e-mailadres en een versleutelde (gehashte) versie van je wachtwoord. Zolang je
            aangemeld bent, bewaren we je sessie samen met het IP-adres en de browser waarmee ze begon, om je account
            veilig te houden. Meld je je aan met Google, dan krijgen we je naam, e-mailadres en profielfoto van Google, en
            bewaren we de aanmeldtokens versleuteld. We gebruiken die tokens niet om iets anders uit je account te lezen.
          </li>
          <li>
            <strong>E-mailadressen voor resultaten.</strong> Vraag je een e-mail als een poll sluit, dan wordt je adres
            voor die ene e-mail gebruikt en gewist zodra die verstuurd is. De eerste keer mailen we je een link om te
            bevestigen dat het jouw adres is; daarna bewaren we een versleutelde (gehashte) versie, zodat je niet opnieuw
            hoeft te bevestigen. Je kunt het altijd{" "}
            <Link href="/forget-email" className="underline underline-offset-4">
              wissen
            </Link>{" "}
            (we mailen je een link om te controleren dat jij het bent).
          </li>
          <li>
            <strong>Uitgenodigde stemmers.</strong> Nodigt de maker van een poll je per e-mail uit, dan bewaren we je
            adres bij die poll om de uitnodiging en maximaal twee herinneringen te sturen, en noteren we of je gestemd
            hebt (niet wat). Antwoorden gaan naar de maker. Die adressen worden gewist zodra de poll sluit. Schrijf je je
            uit, dan vergeten we je uitnodigingen en bewaren we alleen een versleutelde (gehashte) versie van je adres,
            zodat we je nooit meer een uitnodiging mailen.
          </li>
          <li>
            <strong>Je taal.</strong> De taal van wie een poll maakt, wordt bij de poll bewaard, en de taal waarin je
            resultaten vraagt bij die vraag, zodat de e-mails in die taal komen.
          </li>
          <li>
            <strong>Meldingen en berichten.</strong> Wat je schrijft als je een poll meldt of het contactformulier
            gebruikt, plus het e-mailadres dat je ons geeft om te antwoorden.
          </li>
          <li>
            <strong>IP-adressen.</strong> Kort gebruikt om misbruik te stoppen, zoals te veel polls of uploads vanaf één
            verbinding. Die tellers verlopen binnen het uur.
          </li>
        </ul>
      </GuideSection>

      <GuideSection heading="Afbeeldingen">
        <p>
          Afbeeldingen die je aan een poll toevoegt, worden bij de poll bewaard en iedereen met de link kan ze zien. Voor
          een afbeelding bewaard wordt, gaat ze naar de moderatiedienst van OpenAI om te controleren op ongepaste inhoud,
          zoals naakt of geweld. OpenAI controleert alleen de afbeelding; volgens de voorwaarden van deze dienst gebruikt
          het die niet om zijn modellen te trainen. Geüploade afbeeldingen die nooit in een poll terechtkomen, worden na
          een dag gewist.
        </p>
      </GuideSection>

      <GuideSection heading="Je locatie">
        <p>
          Tik je op &ldquo;mijn locatie gebruiken&rdquo; om te zien hoe ver plaatsen zijn, dan blijft je locatie in je
          browser en worden de afstanden daar berekend. Zoek je plaatsen, dan gaat wat je typt (en het gebied waar je in
          zoekt) via onze server naar de kaartdiensten hieronder. We bewaren het niet.
        </p>
      </GuideSection>

      <GuideSection heading="AI-assistenten">
        <p>
          Voeg je Pickly toe aan Claude of een andere AI-assistent, dan stuurt de assistent Pickly alleen wat een poll
          nodig heeft: de vraag, de opties en de instellingen, of de link van een poll waar je naar vraagt. Vraag je de
          resultaten per e-mail, dan stuurt hij ook je e-mailadres, dat na die e-mail gewist wordt, zoals bij elke poll.
          Pickly krijgt de rest van je gesprek nooit. Polls die zo gemaakt worden, worden bewaard zoals elke andere poll
          en zijn niet aan een account gekoppeld tot je hun beheerlink opent en je aanmeldt. Wat je in de chat schrijft,
          wordt verwerkt door de aanbieder van de assistent, onder diens eigen privacybeleid.
        </p>
        <p>
          Om te zien hoe Pickly zo gebruikt wordt, tellen we welke assistent verbinding maakte (de naam die hij geeft,
          zoals Claude of ChatGPT), welke actie hij gebruikte en of die lukte, maar niet wat hij stuurde.
        </p>
      </GuideSection>

      <GuideSection heading="Gebruikstellingen">
        <p>
          Om te zien welke pagina&apos;s en sjablonen mensen gebruiken, telt Pickly paginaweergaven, klikken op links en
          knoppen, en wanneer een poll gemaakt of een stem uitgebracht wordt. Het telt ook wanneer een kaart getoond
          wordt of een plaats gezocht of op de kaart aangetikt wordt, hoeveel resultaten er terugkwamen, en hoeveel
          plaatsen in een nieuwe poll gekozen werden via zoeken of de kaart in plaats van getypt. Dat wordt bewaard in
          onze eigen database en niemand anders krijgt het. Elke telling bewaart de pagina, waarop geklikt werd, de site
          die hiernaar linkte, het soort toestel en het land, maar nooit je adres, je naam, wat je in een poll of
          zoekopdracht typte, of waar je op de kaart keek. Ben je aangemeld, dan is ze aan je account gekoppeld, wat ons
          ook toont hoeveel Pickly met en zonder account gebruikt wordt. Die koppeling verdwijnt als je je account
          verwijdert.
        </p>
        <p>
          Om unieke bezoekers te tellen, worden je verbinding en browser omgezet in een code die elke dag verandert,
          zodat ze niet tot jou te herleiden is en je niet van dag tot dag kan volgen. Daar wordt geen cookie voor
          gebruikt. Tellingen worden na ongeveer 13 maanden gewist.
        </p>
      </GuideSection>

      <GuideSection heading="Cookies">
        <ul>
          <li>
            <strong>pickly_voter</strong> onthoudt je stemmen in deze browser, een jaar lang.
          </li>
          <li>
            <strong>Een sessiecookie</strong> houdt je aangemeld, tot 30 dagen.
          </li>
          <li>
            <strong>pickly_unlocked</strong> onthoudt welke polls met wachtwoord je opende, 30 dagen lang, zodat je elk
            wachtwoord maar één keer typt.
          </li>
          <li>
            <strong>pickly_lang</strong> onthoudt de taal die je koos, een jaar lang.
          </li>
          <li>Je keuze voor licht of donker thema wordt in de opslag van je browser bewaard.</li>
        </ul>
        <p>
          Die zijn nodig om de site te laten werken, dus er is geen cookiebanner. We gebruiken geen advertentie- of
          analysecookies.
        </p>
      </GuideSection>

      <GuideSection heading="Diensten die Pickly helpen draaien">
        <ul>
          <li>
            <strong>Cloudflare</strong> host de site, bewaart afbeeldingen en verstuurt account-, uitnodigings- en
            resultatenmails. Het houdt gebruikstellingen tot een dag bij voor ze naar onze database gaan, en draait
            Turnstile, de botcontrole op het contactformulier. Onze e-mails laden hun lettertypes van Google Fonts als
            je ze opent.
          </li>
          <li>
            <strong>Neon</strong> host de database, in Frankfurt (EU).
          </li>
          <li>
            <strong>Upstash</strong> houdt de kortlevende tellers bij die misbruik stoppen.
          </li>
          <li>
            <strong>OpenAI</strong> controleert geüploade afbeeldingen op ongepaste inhoud.
          </li>
          <li>
            <strong>Google</strong> bevestigt wie je bent, alleen als je ervoor kiest om je ermee aan te melden.
          </li>
          <li>
            <strong>Photon, Overpass en OpenFreeMap</strong> (gebouwd op OpenStreetMap) zorgen voor het zoeken naar
            plaatsen en de kaarten. Kaartbeelden laden rechtstreeks van OpenFreeMap, dat dus je IP-adres ziet.
            Plaatsnamen komen ook van Overture Maps, waarvan we een kopie bewaren, zodat zoeken daarin niets deelt.
          </li>
        </ul>
        <p>
          Sommige van deze diensten zijn gevestigd in de Verenigde Staten. Waar gegevens de EU verlaten, vallen ze onder
          de waarborgen die deze diensten bieden, zoals de standaardcontractbepalingen van de EU.
        </p>
      </GuideSection>

      <GuideSection heading="Hoelang we het bewaren">
        <p>
          Polls en hun stemmen blijven tot de maker ze verwijdert via &ldquo;Mijn polls&rdquo;. Polls die zonder account
          gemaakt zijn, kunnen op verzoek verwijderd worden. Accounts blijven tot je ons vraagt het jouwe te verwijderen.
          We verwijderen dan ook de polls die je maakte, tenzij je ze wilt houden.
        </p>
      </GuideSection>

      <GuideSection heading="Je rechten">
        <p>
          Je kunt vragen om de gegevens die we over je hebben in te zien, te verbeteren, te laten wissen of naar je te
          laten sturen, en je kunt bezwaar maken tegen hoe we ze gebruiken. Stuur een verzoek via het{" "}
          <Link href={href("/contact")}>contactformulier</Link> en je krijgt binnen de maand een antwoord. Ben je niet
          tevreden met hoe we ermee omgaan, dan kun je een klacht indienen bij de Belgische Gegevensbeschermingsautoriteit.
        </p>
      </GuideSection>
    </>
  );
}

function French({ href }: BodyProps) {
  return (
    <>
      <GuideSection heading="Qui gère Pickly">
        <p>
          Pickly ([votre domaine]) est un petit projet indépendant mené par [nom et pays de l&apos;exploitant], responsable des
          données décrites ici. Pour toute question ou demande concernant vos données, utilisez le{" "}
          <Link href={href("/contact")}>formulaire de contact</Link>.
        </p>
      </GuideSection>

      <GuideSection heading="Ce que nous conservons">
        <ul>
          <li>
            <strong>Les sondages.</strong> La question, les options, les images et les réglages que vous saisissez.
            Toute personne qui a le lien d&apos;un sondage peut le voir : n&apos;y mettez donc rien de privé.
          </li>
          <li>
            <strong>Les votes.</strong> Votre bulletin, enregistré sous un code aléatoire, pas sous votre nom ni votre
            adresse IP. Ce code vient d&apos;un cookie de votre navigateur, ou de votre compte si vous êtes connecté,
            pour que vous puissiez modifier votre vote plus tard.
          </li>
          <li>
            <strong>Les noms sur les sondages qui affichent qui a voté.</strong> Le créateur d&apos;un sondage peut
            choisir d&apos;afficher qui a voté quoi. Il liste alors les noms des votants, chacun choisit le sien, et
            toute personne qui a le lien voit chaque nom à côté des réponses de cette personne. Si vous demandez à être
            ajouté à un tel sondage, nous conservons le nom que vous tapez, pour que le créateur l&apos;accepte ou le
            refuse. Ces noms restent avec le sondage, comme ses options.
          </li>
          <li>
            <strong>Les comptes.</strong> Votre adresse e-mail et une version chiffrée (hachée) de votre mot de passe.
            Tant que vous êtes connecté, nous conservons votre session avec l&apos;adresse IP et le navigateur depuis
            lesquels elle a commencé, pour protéger votre compte. Si vous vous connectez avec Google, nous recevons de
            Google votre nom, votre adresse e-mail et votre photo de profil, et conservons ses jetons de connexion
            chiffrés. Nous n&apos;utilisons pas ces jetons pour lire quoi que ce soit d&apos;autre dans votre compte.
          </li>
          <li>
            <strong>Les adresses e-mail pour les résultats.</strong> Si vous demandez un e-mail à la clôture d&apos;un
            sondage, votre adresse sert à cet unique e-mail et est effacée une fois celui-ci envoyé. La première fois,
            nous vous envoyons un lien pour confirmer qu&apos;elle est bien la vôtre ; ensuite, nous en gardons une
            version chiffrée (hachée) pour que vous n&apos;ayez pas à confirmer à nouveau.{" "}
            <Link href="/forget-email" className="underline underline-offset-4">
              Effacez-la
            </Link>{" "}
            quand vous voulez (nous vous envoyons un lien pour vérifier que c&apos;est bien vous).
          </li>
          <li>
            <strong>Les votants invités.</strong> Quand le créateur d&apos;un sondage vous invite par e-mail, nous
            conservons votre adresse avec ce sondage pour envoyer l&apos;invitation et jusqu&apos;à deux rappels, et
            notons si vous avez voté (pas comment). Les réponses vont au créateur. Ces adresses sont effacées à la
            clôture du sondage. Si vous vous désabonnez, nous oublions vos invitations et ne gardons qu&apos;une version
            chiffrée (hachée) de votre adresse, pour ne plus jamais vous envoyer d&apos;invitation.
          </li>
          <li>
            <strong>Votre langue.</strong> La langue du créateur d&apos;un sondage est conservée avec le sondage, et la
            langue dans laquelle vous demandez des résultats avec cette demande, pour que les e-mails arrivent dans
            cette langue.
          </li>
          <li>
            <strong>Les signalements et messages.</strong> Ce que vous écrivez quand vous signalez un sondage ou
            utilisez le formulaire de contact, ainsi que l&apos;adresse e-mail que vous nous donnez pour vous répondre.
          </li>
          <li>
            <strong>Les adresses IP.</strong> Utilisées brièvement pour empêcher les abus, comme trop de sondages ou
            d&apos;images envoyés depuis une même connexion. Ces compteurs expirent en moins d&apos;une heure.
          </li>
        </ul>
      </GuideSection>

      <GuideSection heading="Les images">
        <p>
          Les images que vous ajoutez à un sondage sont conservées avec lui, et toute personne qui a le lien peut les
          voir. Avant d&apos;être enregistrée, une image est envoyée au service de modération d&apos;OpenAI pour vérifier
          qu&apos;elle ne contient pas de contenu inapproprié, comme de la nudité ou de la violence. OpenAI ne fait que
          vérifier l&apos;image ; selon ses conditions pour ce service, il ne l&apos;utilise pas pour entraîner ses
          modèles. Les images envoyées qui ne finissent dans aucun sondage sont effacées après un jour.
        </p>
      </GuideSection>

      <GuideSection heading="Votre position">
        <p>
          Si vous touchez &laquo;&nbsp;utiliser ma position&nbsp;&raquo; pour voir la distance des lieux, votre position
          reste dans votre navigateur et sert à y calculer les distances. Quand vous cherchez des lieux, ce que vous
          tapez (et la zone autour de laquelle vous cherchez) passe par notre serveur vers les services de cartographie
          ci-dessous. Nous ne le conservons pas.
        </p>
      </GuideSection>

      <GuideSection heading="Les assistants IA">
        <p>
          Si vous ajoutez Pickly à Claude ou à un autre assistant IA, l&apos;assistant n&apos;envoie à Pickly que ce
          dont un sondage a besoin : la question, les options et les réglages, ou le lien d&apos;un sondage dont vous
          parlez. Si vous demandez les résultats par e-mail, il envoie aussi votre adresse, effacée après cet e-mail,
          comme pour tout sondage. Pickly ne reçoit jamais le reste de votre conversation. Les sondages créés ainsi sont
          conservés comme les autres et ne sont liés à aucun compte tant que vous n&apos;ouvrez pas leur lien de gestion
          en étant connecté. Ce que vous écrivez dans la conversation est traité par le fournisseur de l&apos;assistant,
          selon sa propre politique de confidentialité.
        </p>
        <p>
          Pour voir comment Pickly est utilisé de cette façon, nous comptons quel assistant s&apos;est connecté (le nom
          qu&apos;il donne, comme Claude ou ChatGPT), quelle action il a utilisée et si elle a fonctionné, mais pas ce
          qu&apos;il a envoyé.
        </p>
      </GuideSection>

      <GuideSection heading="Statistiques d’utilisation">
        <p>
          Pour voir quelles pages et quels modèles sont utilisés, Pickly compte les pages vues, les clics sur les liens
          et les boutons, et la création d&apos;un sondage ou l&apos;envoi d&apos;un vote. Il compte aussi
          l&apos;affichage d&apos;une carte, les recherches de lieux et les touches sur la carte, le nombre de résultats
          obtenus, et combien de lieux d&apos;un nouveau sondage ont été choisis par la recherche ou la carte plutôt que
          tapés. Ces données sont conservées dans notre propre base de données et ne sont transmises à personne. Chaque
          comptage garde la page, l&apos;élément cliqué, le site qui renvoyait ici, le type d&apos;appareil et le pays,
          mais jamais votre adresse, votre nom, ce que vous avez tapé dans un sondage ou une recherche, ni
          l&apos;endroit que vous avez regardé sur la carte. Si vous êtes connecté, il est lié à votre compte, ce qui
          nous montre aussi l&apos;usage de Pickly avec et sans compte. Ce lien disparaît quand vous supprimez votre
          compte.
        </p>
        <p>
          Pour compter les visiteurs uniques, votre connexion et votre navigateur sont transformés en un code qui change
          chaque jour : il ne permet pas de remonter jusqu&apos;à vous ni de vous suivre d&apos;un jour à
          l&apos;autre. Aucun cookie n&apos;est utilisé pour cela. Les comptages sont effacés après environ 13 mois.
        </p>
      </GuideSection>

      <GuideSection heading="Cookies">
        <ul>
          <li>
            <strong>pickly_voter</strong> retient vos votes dans ce navigateur, pendant un an.
          </li>
          <li>
            <strong>Un cookie de session</strong> vous garde connecté, jusqu&apos;à 30 jours.
          </li>
          <li>
            <strong>pickly_unlocked</strong> retient les sondages protégés par mot de passe que vous avez ouverts,
            pendant 30 jours, pour que vous ne tapiez chaque mot de passe qu&apos;une fois.
          </li>
          <li>
            <strong>pickly_lang</strong> retient la langue que vous avez choisie, pendant un an.
          </li>
          <li>Votre choix de mode clair ou sombre est gardé dans le stockage de votre navigateur.</li>
        </ul>
        <p>
          Ils sont nécessaires au fonctionnement du site, il n&apos;y a donc pas de bandeau de cookies. Nous
          n&apos;utilisons pas de cookies publicitaires ni d&apos;analyse.
        </p>
      </GuideSection>

      <GuideSection heading="Les services qui font fonctionner Pickly">
        <ul>
          <li>
            <strong>Cloudflare</strong> héberge le site, stocke les images et envoie les e-mails de compte,
            d&apos;invitation et de résultats. Il garde les statistiques d&apos;utilisation jusqu&apos;à un jour avant
            qu&apos;elles rejoignent notre base de données, et fournit Turnstile, la vérification anti-robot du
            formulaire de contact. Nos e-mails chargent leurs polices depuis Google Fonts quand vous les ouvrez.
          </li>
          <li>
            <strong>Neon</strong> héberge la base de données, à Francfort (UE).
          </li>
          <li>
            <strong>Upstash</strong> conserve les compteurs de courte durée qui empêchent les abus.
          </li>
          <li>
            <strong>OpenAI</strong> vérifie que les images envoyées ne contiennent pas de contenu inapproprié.
          </li>
          <li>
            <strong>Google</strong> confirme votre identité, seulement si vous choisissez de vous connecter avec.
          </li>
          <li>
            <strong>Photon, Overpass et OpenFreeMap</strong> (basés sur OpenStreetMap) font fonctionner la recherche de
            lieux et les cartes. Les images de carte se chargent directement depuis OpenFreeMap, qui voit donc votre
            adresse IP. Les noms de lieux viennent aussi d&apos;Overture Maps, dont nous gardons une copie : les
            chercher ne partage rien.
          </li>
        </ul>
        <p>
          Certains de ces services sont établis aux États-Unis. Quand des données quittent l&apos;UE, elles sont
          couvertes par les garanties que ces services offrent, comme les clauses contractuelles types de l&apos;UE.
        </p>
      </GuideSection>

      <GuideSection heading="Combien de temps nous les gardons">
        <p>
          Les sondages et leurs votes restent jusqu&apos;à ce que leur créateur les supprime depuis &laquo;&nbsp;Mes
          sondages&nbsp;&raquo;. Les sondages créés sans compte peuvent être supprimés sur demande. Les comptes restent
          jusqu&apos;à ce que vous nous demandiez de supprimer le vôtre. Nous supprimons alors aussi les sondages que
          vous avez créés, sauf si vous souhaitez les garder.
        </p>
      </GuideSection>

      <GuideSection heading="Vos droits">
        <p>
          Vous pouvez demander à consulter les données que nous avons sur vous, à les corriger, à les faire effacer ou à
          les recevoir, et vous pouvez vous opposer à la façon dont nous les utilisons. Envoyez une demande via le{" "}
          <Link href={href("/contact")}>formulaire de contact</Link> et vous recevrez une réponse dans le mois. Si vous
          n&apos;êtes pas satisfait de la façon dont nous la traitons, vous pouvez porter plainte auprès de
          l&apos;Autorité de protection des données belge.
        </p>
      </GuideSection>
    </>
  );
}
