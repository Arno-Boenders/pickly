import type { Metadata } from "next";
import Link from "next/link";
import { GuideSection } from "@/components/landing/guide-page";
import { localePath, type Locale } from "@/lib/i18n/config";
import { getLocale, localeAlternates } from "@/lib/i18n/server";
import { SHOW_PRO } from "@/lib/show-pro";

const META: Record<Locale, { title: string; description: string; lede: string; updated: string }> = {
  en: {
    title: "Terms of use",
    description:
      "The rules for using Pickly: what you can put in a poll, what happens to it, the free and Pro plans, and who is responsible for what.",
    lede: "Pickly helps groups decide things together. These terms are the deal between you and Pickly when you make a poll, vote in one or use Pickly through an AI assistant. By using the site, you agree to them.",
    updated: "Last updated 30 October 2026",
  },
  nl: {
    title: "Gebruiksvoorwaarden",
    description:
      "De regels om Pickly te gebruiken: wat je in een poll mag zetten, wat ermee gebeurt, het gratis plan en Pro, en wie waarvoor verantwoordelijk is.",
    lede: "Pickly helpt groepen om samen te beslissen. Deze voorwaarden zijn de afspraak tussen jou en Pickly als je een poll maakt, erop stemt of Pickly via een AI-assistent gebruikt. Door de site te gebruiken, ga je ermee akkoord.",
    updated: "Laatst bijgewerkt op 30 oktober 2026",
  },
  fr: {
    title: "Conditions d’utilisation",
    description:
      "Les règles d’utilisation de Pickly : ce que vous pouvez mettre dans un sondage, ce qu’il en advient, les offres gratuite et Pro, et qui est responsable de quoi.",
    lede: "Pickly aide les groupes à décider ensemble. Ces conditions sont l’accord entre vous et Pickly quand vous créez un sondage, y votez ou utilisez Pickly via un assistant IA. En utilisant le site, vous les acceptez.",
    updated: "Dernière mise à jour : 30 octobre 2026",
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const meta = META[locale];
  return { title: meta.title, description: meta.description, alternates: localeAlternates(locale, "/terms") };
}

export default async function TermsPage() {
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
          Pickly ([your domain]) is a small independent project run by [operator name and country]. Questions about these
          terms go through the <Link href={href("/contact")}>contact form</Link>.
        </p>
      </GuideSection>

      <GuideSection heading="Using Pickly">
        <ul>
          <li>
            You can make polls and vote without an account. An account keeps your polls in one place and lets you
            manage them. Keep your password to yourself; you&apos;re responsible for what happens in your account.
          </li>
          <li>
            Anyone with a poll&apos;s link can open it, vote and see its results. Don&apos;t put anything in a poll that
            you wouldn&apos;t want the people you share it with, or anyone they pass the link to, to see.
          </li>
          <li>
            Pickly can also be used from AI assistants such as Claude and ChatGPT. Polls made that way follow these same
            terms, and the assistant itself follows its provider&apos;s terms.
          </li>
        </ul>
      </GuideSection>

      <GuideSection heading="What you put in a poll">
        <p>
          What you write and upload stays yours. You let Pickly store it and show it to the people who open the poll,
          for as long as the poll exists. Don&apos;t use Pickly for:
        </p>
        <ul>
          <li>anything illegal, or content you don&apos;t have the right to share;</li>
          <li>hateful, harassing, violent or sexual content, or anything involving minors;</li>
          <li>spam, scams, phishing, or collecting other people&apos;s personal details;</li>
          <li>getting around limits, overloading the site, or reaching parts of it that aren&apos;t meant for you.</li>
        </ul>
        <p>
          Anyone can report a poll from its page. We may remove polls or pictures, and close accounts, that break these
          rules, without notice when it&apos;s serious.
        </p>
      </GuideSection>

      {SHOW_PRO ? (
        <GuideSection heading="Free and Pro">
          <p>
            Pickly is free to use within the limits shown on the <Link href={href("/pricing")}>pricing page</Link>. Pro
            removes some of those limits. If you pay for Pro, the price and period shown when you buy apply, and you can
            stop it from renewing at any time. We may change the free limits or what Pro includes; changes to a paid plan
            apply from your next period, and we&apos;ll tell you beforehand.
          </p>
        </GuideSection>
      ) : (
        <GuideSection heading="Free">
          <p>Pickly is free to use. Some things have limits, like the number of voters per poll; the site shows them where they apply. We may change those limits, and we&apos;ll email account holders about important changes.</p>
        </GuideSection>
      )}

      <GuideSection heading="Ending things">
        <p>
          You can stop using Pickly at any time, delete your polls under My polls, and ask for your account to be deleted
          through the contact form. We may stop offering Pickly, or parts of it; if we do, we&apos;ll give account
          holders reasonable notice so they can save what they need.
        </p>
      </GuideSection>

      <GuideSection heading="No guarantees">
        <p>
          Pickly is offered as it is. We work to keep it running and your polls safe, but we can&apos;t promise it will
          always be available or free of errors, so don&apos;t rely on it for anything where a lost poll or vote would
          cause real harm. Pickly counts the votes it receives; the group decides what to do with the result.
        </p>
      </GuideSection>

      <GuideSection heading="Responsibility">
        <p>
          As far as the law allows, Pickly isn&apos;t liable for indirect losses, such as lost profits or data, or for
          what people do with a poll&apos;s outcome. Nothing in these terms limits liability for intent or gross
          negligence, or your rights as a consumer under Belgian and EU law.
        </p>
      </GuideSection>

      <GuideSection heading="Changes and law">
        <p>
          We may update these terms; the date at the top shows the latest version, and we&apos;ll email account holders
          about important changes. Belgian law applies. If you live elsewhere in the EU, you also keep the protection of
          your own country&apos;s consumer law and can go to its courts. How we handle personal data is in the{" "}
          <Link href={href("/privacy")}>privacy policy</Link>.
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
          Pickly ([jouw domein]) is een klein, onafhankelijk project van [naam en land van de beheerder]. Vragen over deze
          voorwaarden stel je via het <Link href={href("/contact")}>contactformulier</Link>.
        </p>
      </GuideSection>

      <GuideSection heading="Pickly gebruiken">
        <ul>
          <li>
            Je kunt polls maken en stemmen zonder account. Met een account staan je polls op één plek en kun je ze
            beheren. Houd je wachtwoord voor jezelf; je bent verantwoordelijk voor wat er in je account gebeurt.
          </li>
          <li>
            Iedereen met de link van een poll kan hem openen, stemmen en de resultaten zien. Zet niets in een poll wat je
            niet wilt laten zien aan de mensen met wie je hem deelt, of aan wie zij de link doorgeven.
          </li>
          <li>
            Pickly kan ook gebruikt worden vanuit AI-assistenten zoals Claude en ChatGPT. Polls die zo gemaakt worden,
            volgen dezelfde voorwaarden, en de assistent zelf volgt de voorwaarden van zijn aanbieder.
          </li>
        </ul>
      </GuideSection>

      <GuideSection heading="Wat je in een poll zet">
        <p>
          Wat je schrijft en uploadt, blijft van jou. Je laat Pickly het bewaren en tonen aan de mensen die de poll
          openen, zolang de poll bestaat. Gebruik Pickly niet voor:
        </p>
        <ul>
          <li>iets wat illegaal is, of inhoud die je niet mag delen;</li>
          <li>haatdragende, intimiderende, gewelddadige of seksuele inhoud, of iets waarbij minderjarigen betrokken zijn;</li>
          <li>spam, oplichting, phishing, of het verzamelen van persoonsgegevens van anderen;</li>
          <li>limieten omzeilen, de site overbelasten, of delen ervan bereiken die niet voor jou bedoeld zijn.</li>
        </ul>
        <p>
          Iedereen kan een poll melden vanaf de pagina ervan. We kunnen polls of afbeeldingen verwijderen, en accounts
          sluiten, die deze regels breken, zonder voorafgaande melding als het ernstig is.
        </p>
      </GuideSection>

      {SHOW_PRO ? (
        <GuideSection heading="Gratis en Pro">
          <p>
            Pickly is gratis te gebruiken binnen de limieten op de <Link href={href("/pricing")}>prijzenpagina</Link>. Pro
            heft een deel van die limieten op. Betaal je voor Pro, dan gelden de prijs en de periode die bij de aankoop
            getoond worden, en kun je de verlenging altijd stopzetten. We kunnen de gratis limieten of wat Pro bevat
            veranderen; wijzigingen aan een betaald plan gelden vanaf je volgende periode, en we laten het je vooraf weten.
          </p>
        </GuideSection>
      ) : (
        <GuideSection heading="Gratis">
          <p>Pickly is gratis te gebruiken. Voor sommige dingen gelden limieten, zoals het aantal stemmers per poll; de site toont ze waar ze gelden. We kunnen die limieten veranderen, en we mailen accounthouders over belangrijke wijzigingen.</p>
        </GuideSection>
      )}

      <GuideSection heading="Stoppen">
        <p>
          Je kunt altijd stoppen met Pickly, je polls verwijderen onder Mijn polls, en via het contactformulier vragen om
          je account te verwijderen. We kunnen stoppen met Pickly, of met delen ervan; doen we dat, dan laten we
          accounthouders dat redelijk op voorhand weten, zodat ze kunnen bewaren wat ze nodig hebben.
        </p>
      </GuideSection>

      <GuideSection heading="Geen garanties">
        <p>
          Pickly wordt aangeboden zoals het is. We doen ons best om het draaiende en je polls veilig te houden, maar we
          kunnen niet beloven dat het altijd beschikbaar of foutloos is, dus vertrouw er niet op voor iets waarbij een
          verloren poll of stem echte schade zou veroorzaken. Pickly telt de stemmen die het ontvangt; de groep beslist
          wat ze met de uitslag doet.
        </p>
      </GuideSection>

      <GuideSection heading="Aansprakelijkheid">
        <p>
          Voor zover de wet het toelaat, is Pickly niet aansprakelijk voor indirecte schade, zoals gederfde winst of
          verloren gegevens, of voor wat mensen met de uitslag van een poll doen. Niets in deze voorwaarden beperkt de
          aansprakelijkheid voor opzet of zware fout, of je rechten als consument volgens het Belgische en
          Europese recht.
        </p>
      </GuideSection>

      <GuideSection heading="Wijzigingen en toepasselijk recht">
        <p>
          We kunnen deze voorwaarden bijwerken; de datum bovenaan toont de laatste versie, en we mailen accounthouders
          over belangrijke wijzigingen. Het Belgische recht is van toepassing. Woon je elders in de EU, dan behoud je ook
          de bescherming van het consumentenrecht van je eigen land en kun je naar de rechtbanken daar stappen. Hoe we met
          persoonsgegevens omgaan, staat in het <Link href={href("/privacy")}>privacybeleid</Link>.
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
          Pickly ([votre domaine]) est un petit projet indépendant mené par [nom et pays de l&apos;exploitant]. Les questions sur ces
          conditions passent par le <Link href={href("/contact")}>formulaire de contact</Link>.
        </p>
      </GuideSection>

      <GuideSection heading="Utiliser Pickly">
        <ul>
          <li>
            Vous pouvez créer des sondages et voter sans compte. Un compte rassemble vos sondages et vous permet de les
            gérer. Gardez votre mot de passe pour vous ; vous êtes responsable de ce qui se passe dans votre compte.
          </li>
          <li>
            Toute personne qui a le lien d&apos;un sondage peut l&apos;ouvrir, voter et voir les résultats. Ne mettez
            rien dans un sondage que vous ne voudriez pas montrer aux personnes avec qui vous le partagez, ni à celles à
            qui elles transmettent le lien.
          </li>
          <li>
            Pickly peut aussi être utilisé depuis des assistants IA comme Claude et ChatGPT. Les sondages créés ainsi
            suivent ces mêmes conditions, et l&apos;assistant suit celles de son fournisseur.
          </li>
        </ul>
      </GuideSection>

      <GuideSection heading="Ce que vous mettez dans un sondage">
        <p>
          Ce que vous écrivez et envoyez vous appartient. Vous autorisez Pickly à le conserver et à le montrer aux personnes
          qui ouvrent le sondage, tant que celui-ci existe. N&apos;utilisez pas Pickly pour :
        </p>
        <ul>
          <li>quoi que ce soit d&apos;illégal, ou un contenu que vous n&apos;avez pas le droit de partager ;</li>
          <li>un contenu haineux, harcelant, violent ou sexuel, ou impliquant des mineurs ;</li>
          <li>du spam, des arnaques, de l&apos;hameçonnage, ou la collecte de données personnelles d&apos;autrui ;</li>
          <li>contourner des limites, surcharger le site, ou accéder à des parties qui ne vous sont pas destinées.</li>
        </ul>
        <p>
          Chacun peut signaler un sondage depuis sa page. Nous pouvons supprimer les sondages ou images, et fermer les
          comptes, qui enfreignent ces règles, sans préavis quand c&apos;est grave.
        </p>
      </GuideSection>

      {SHOW_PRO ? (
        <GuideSection heading="Gratuit et Pro">
          <p>
            Pickly est gratuit dans les limites indiquées sur la <Link href={href("/pricing")}>page des tarifs</Link>. Pro
            lève certaines de ces limites. Si vous payez Pro, le prix et la période affichés lors de l&apos;achat
            s&apos;appliquent, et vous pouvez arrêter le renouvellement à tout moment. Nous pouvons modifier les limites
            gratuites ou le contenu de Pro ; les changements d&apos;une offre payante s&apos;appliquent à partir de votre
            période suivante, et nous vous prévenons à l&apos;avance.
          </p>
        </GuideSection>
      ) : (
        <GuideSection heading="Gratuit">
          <p>Pickly est gratuit. Certaines choses ont des limites, comme le nombre de votants par sondage ; le site les indique là où elles s&apos;appliquent. Nous pouvons modifier ces limites, et nous prévenons les titulaires de compte par e-mail des changements importants.</p>
        </GuideSection>
      )}

      <GuideSection heading="Arrêter">
        <p>
          Vous pouvez arrêter d&apos;utiliser Pickly à tout moment, supprimer vos sondages dans Mes sondages, et demander
          la suppression de votre compte via le formulaire de contact. Nous pouvons cesser de proposer Pickly, ou une
          partie de celui-ci ; le cas échéant, nous préviendrons les titulaires de compte dans un délai raisonnable
          pour qu&apos;ils puissent sauvegarder ce dont ils ont besoin.
        </p>
      </GuideSection>

      <GuideSection heading="Aucune garantie">
        <p>
          Pickly est proposé tel quel. Nous faisons le nécessaire pour qu&apos;il fonctionne et que vos sondages soient en
          sécurité, mais nous ne pouvons pas promettre qu&apos;il sera toujours disponible ou exempt d&apos;erreurs :
          ne vous y fiez pas pour quoi que ce soit où la perte d&apos;un sondage ou d&apos;un vote causerait un réel
          préjudice. Pickly compte les votes qu&apos;il reçoit ; le groupe décide quoi faire du résultat.
        </p>
      </GuideSection>

      <GuideSection heading="Responsabilité">
        <p>
          Dans la mesure permise par la loi, Pickly n&apos;est pas responsable des dommages indirects, comme un manque à
          gagner ou une perte de données, ni de ce que les gens font du résultat d&apos;un sondage. Rien dans ces
          conditions ne limite la responsabilité en cas de faute intentionnelle ou de faute lourde, ni vos droits de
          consommateur selon le droit belge et européen.
        </p>
      </GuideSection>

      <GuideSection heading="Modifications et droit applicable">
        <p>
          Nous pouvons mettre à jour ces conditions ; la date en haut indique la dernière version, et nous prévenons
          les titulaires de compte par e-mail des changements importants. Le droit belge s&apos;applique. Si vous vivez
          ailleurs dans l&apos;UE, vous gardez aussi la protection du droit de la consommation de votre pays et pouvez
          saisir ses tribunaux. La façon dont nous traitons les données personnelles est décrite dans la{" "}
          <Link href={href("/privacy")}>politique de confidentialité</Link>.
        </p>
      </GuideSection>
    </>
  );
}
