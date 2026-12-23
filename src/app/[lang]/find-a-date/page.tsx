import type { Metadata } from "next";
import { CalendarDays } from "lucide-react";
import { ExampleOptions } from "@/components/landing/example-options";
import { UseCasePage, type UseCaseContent } from "@/components/landing/use-case-page";
import type { Locale } from "@/lib/i18n/config";
import { getLocale, localeAlternates } from "@/lib/i18n/server";
import { withPro } from "@/lib/show-pro";

type Page = { metaTitle: string; description: string; content: UseCaseContent };

const PAGES: Record<Locale, Page> = {
  en: {
    metaTitle: "Find a date that works for everyone · Pickly",
    description:
      "Add a few dates, share one link, and everyone says yes, if need be, or no to each day. A free, simple Doodle alternative: no accounts for you or your friends.",
    content: {
      starter: "date",
      path: "/find-a-date",
      title: "Find a date that works for everyone",
      intro:
        "Add the days you have in mind, send one link to the group, and everyone says yes, if need be, or no to each one. The day most people can make wins. No back-and-forth, no sign-ups.",
      cta: "Start a date poll",
      visual: (
        <ExampleOptions
          label="Example dates"
          options={[
            { icon: CalendarDays, title: "Fri 10 Oct · 19:30", detail: "6 of 8 can make it" },
            { icon: CalendarDays, title: "Sat 11 Oct · 19:30", detail: "8 of 8 can make it" },
            { icon: CalendarDays, title: "Sun 12 Oct · 14:00", detail: "3 of 8 can make it" },
          ]}
        />
      ),
      steps: [
        {
          title: "Add the dates",
          body: "Pick days from the calendar, with a time if it matters, and a short note like “after the match”.",
        },
        {
          title: "Share one link",
          body: "Drop it in the group chat. Everyone answers yes, if need be, or no for each day, on any phone, without an account.",
        },
        {
          title: "See the day that works",
          body: "Results update as people vote. Pickly can email you the outcome when voting closes, and you can let voters ask for it too.",
        },
      ],
      sections: [
        {
          heading: "A simpler Doodle alternative",
          body: (
            <>
              <p>
                Scheduling tools tend to grow calendars, logins and upsells. Pickly does one thing: you list the
                dates, people say which ones they can make, and the best day is at the top.
              </p>
              <p>
                Nobody signs up, not you and not your friends. The poll closes on its own after a day, or at whatever
                time you set, so nobody has to chase the last few people.
              </p>
            </>
          ),
        },
        {
          heading: "Dates, times or both",
          body: (
            <p>
              Planning a weekend away? Use dates. Already know the day and only need a kick-off time? Use times. Add a
              time to a date for a dinner, and a note to any option so people know what they&apos;re agreeing to.
            </p>
          ),
        },
      ],
      faq: [
        {
          q: "What does “if need be” mean?",
          a: "That someone could make it, but would rather not. It counts as half a yes, so a day everyone can comfortably make beats one where half the group would be stretching. If you'd rather people just tick the days they can make, pick “Pick several” as the voting style instead.",
        },
        {
          q: "Do my friends need an account?",
          a: "No. They open the link and vote. You don't need one either; an account only adds a list of your polls and the option to close or reopen them.",
        },
        { q: "How many people can vote?", a: withPro("Up to 20 per poll for free.", "Pro removes that limit.") },
        {
          q: "Can I change the dates after sharing the link?",
          a: "Yes. Open the poll on the device you made it on, or while signed in, and choose “Edit poll”. Once people have voted, the voting style stays fixed, but you can still add or change dates.",
        },
      ],
    },
  },
  nl: {
    metaTitle: "Een datum vinden die iedereen past · Pickly",
    description:
      "Zet er een paar datums in, deel één link, en iedereen zegt ja, misschien of nee tegen elke dag. Een gratis, eenvoudig alternatief voor Doodle: geen accounts voor jou of je vrienden.",
    content: {
      starter: "date",
      path: "/find-a-date",
      title: "Een datum vinden die iedereen past",
      intro:
        "Zet de dagen die je in gedachten hebt erin, stuur één link naar de groep, en iedereen zegt ja, misschien of nee tegen elke dag. De dag waarop de meeste mensen kunnen, wint. Geen heen-en-weergepraat, geen accounts.",
      cta: "Begin een datumpoll",
      visual: (
        <ExampleOptions
          label="Voorbeelddatums"
          options={[
            { icon: CalendarDays, title: "vr 10 okt · 19:30", detail: "6 van 8 kunnen" },
            { icon: CalendarDays, title: "za 11 okt · 19:30", detail: "8 van 8 kunnen" },
            { icon: CalendarDays, title: "zo 12 okt · 14:00", detail: "3 van 8 kunnen" },
          ]}
        />
      ),
      steps: [
        {
          title: "Zet de datums erin",
          body: "Kies dagen in de kalender, met een uur als dat ertoe doet, en een korte notitie zoals “na de match”.",
        },
        {
          title: "Deel één link",
          body: "Zet hem in de groepschat. Iedereen antwoordt ja, misschien of nee voor elke dag, op elke telefoon, zonder account.",
        },
        {
          title: "Zie welke dag past",
          body: "De resultaten veranderen terwijl mensen stemmen. Pickly kan je de uitslag mailen als het stemmen sluit, en je kunt stemmers dat ook laten vragen.",
        },
      ],
      sections: [
        {
          heading: "Een eenvoudiger alternatief voor Doodle",
          body: (
            <>
              <p>
                Planningstools krijgen al snel agenda&apos;s, logins en betaalde extra&apos;s. Pickly doet één ding: jij
                zet de datums erin, mensen zeggen op welke ze kunnen, en de beste dag staat bovenaan.
              </p>
              <p>
                Niemand hoeft een account te maken, jij niet en je vrienden niet. De poll sluit vanzelf na een dag, of
                op het moment dat jij kiest, zodat niemand achter de laatste mensen aan hoeft.
              </p>
            </>
          ),
        },
        {
          heading: "Datums, tijden of allebei",
          body: (
            <p>
              Een weekendje weg plannen? Gebruik datums. Ligt de dag al vast en zoek je alleen een beginuur? Gebruik
              tijden. Zet een uur bij een datum voor een etentje, en een notitie bij elke optie, zodat mensen weten
              waar ze ja op zeggen.
            </p>
          ),
        },
      ],
      faq: [
        {
          q: "Wat betekent “misschien”?",
          a: "Dat iemand zou kunnen, maar liever niet. Het telt als een halve ja, zodat een dag waarop iedereen makkelijk kan, wint van een dag waarvoor de halve groep moet schuiven. Wil je dat mensen gewoon de dagen aanvinken waarop ze kunnen? Kies dan “Meerdere kiezen” als manier van stemmen.",
        },
        {
          q: "Hebben mijn vrienden een account nodig?",
          a: "Nee. Ze openen de link en stemmen. Jij hebt er ook geen nodig; een account geeft je alleen een lijst van je polls en de mogelijkheid om ze te sluiten of te heropenen.",
        },
        { q: "Hoeveel mensen kunnen stemmen?", a: withPro("Gratis tot 20 per poll.", "Met Pro valt die limiet weg.") },
        {
          q: "Kan ik de datums aanpassen nadat ik de link gedeeld heb?",
          a: "Ja. Open de poll op het toestel waarop je hem maakte, of terwijl je aangemeld bent, en kies “Poll aanpassen”. Zodra er gestemd is, ligt de manier van stemmen vast, maar je kunt nog altijd datums toevoegen of aanpassen.",
        },
      ],
    },
  },
  fr: {
    metaTitle: "Trouver une date qui convient à tout le monde · Pickly",
    description:
      "Ajoutez quelques dates, partagez un seul lien, et chacun répond oui, si besoin ou non pour chaque jour. Une alternative à Doodle gratuite et simple : aucun compte, ni pour vous ni pour vos amis.",
    content: {
      starter: "date",
      path: "/find-a-date",
      title: "Trouver une date qui convient à tout le monde",
      intro:
        "Ajoutez les jours auxquels vous pensez, envoyez un seul lien au groupe, et chacun répond oui, si besoin ou non pour chaque jour. Le jour où le plus de monde est disponible l’emporte. Pas d’allers-retours, pas d’inscription.",
      cta: "Lancer un sondage de dates",
      visual: (
        <ExampleOptions
          label="Exemples de dates"
          options={[
            { icon: CalendarDays, title: "ven. 10 oct. · 19:30", detail: "6 sur 8 disponibles" },
            { icon: CalendarDays, title: "sam. 11 oct. · 19:30", detail: "8 sur 8 disponibles" },
            { icon: CalendarDays, title: "dim. 12 oct. · 14:00", detail: "3 sur 8 disponibles" },
          ]}
        />
      ),
      steps: [
        {
          title: "Ajoutez les dates",
          body: "Choisissez des jours dans le calendrier, avec une heure si elle compte, et une petite note comme « après le match ».",
        },
        {
          title: "Partagez un seul lien",
          body: "Envoyez-le dans la conversation de groupe. Chacun répond oui, si besoin ou non pour chaque jour, sur n’importe quel téléphone, sans compte.",
        },
        {
          title: "Voyez le jour qui convient",
          body: "Les résultats se mettent à jour pendant le vote. Pickly peut vous envoyer le résultat par e-mail à la clôture, et les votants peuvent le demander aussi.",
        },
      ],
      sections: [
        {
          heading: "Une alternative plus simple à Doodle",
          body: (
            <>
              <p>
                Les outils de planification finissent par s&apos;encombrer d&apos;agendas, de connexions et d&apos;offres
                payantes. Pickly fait une seule chose : vous listez les dates, chacun dit lesquelles lui conviennent,
                et le meilleur jour apparaît en tête.
              </p>
              <p>
                Personne ne s&apos;inscrit, ni vous ni vos amis. Le sondage se clôture tout seul après un jour, ou à
                l&apos;heure que vous choisissez, pour que personne n&apos;ait à relancer les retardataires.
              </p>
            </>
          ),
        },
        {
          heading: "Des dates, des heures, ou les deux",
          body: (
            <p>
              Vous organisez un week-end ? Utilisez des dates. Le jour est fixé et il ne manque que l&apos;heure ?
              Utilisez des heures. Ajoutez une heure à une date pour un dîner, et une note à chaque option pour que
              chacun sache à quoi il dit oui.
            </p>
          ),
        },
      ],
      faq: [
        {
          q: "Que veut dire « si besoin » ?",
          a: "Que la personne pourrait venir, mais préférerait éviter. Cela compte pour un demi-oui : un jour qui convient à tout le monde l’emporte sur un jour où la moitié du groupe devrait se forcer. Si vous préférez que chacun coche simplement les jours où il est disponible, choisissez « Choix multiple » comme façon de voter.",
        },
        {
          q: "Mes amis ont-ils besoin d’un compte ?",
          a: "Non. Ils ouvrent le lien et votent. Vous n’en avez pas besoin non plus ; un compte ajoute seulement la liste de vos sondages et la possibilité de les clôturer ou de les rouvrir.",
        },
        {
          q: "Combien de personnes peuvent voter ?",
          a: withPro("Jusqu’à 20 par sondage gratuitement.", "Pro supprime cette limite."),
        },
        {
          q: "Puis-je modifier les dates après avoir partagé le lien ?",
          a: "Oui. Ouvrez le sondage sur l’appareil où vous l’avez créé, ou une fois connecté, et choisissez « Modifier le sondage ». Une fois des votes exprimés, la façon de voter ne change plus, mais vous pouvez encore ajouter ou modifier des dates.",
        },
      ],
    },
  },
};

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const page = PAGES[locale];
  return { title: { absolute: page.metaTitle }, description: page.description, alternates: localeAlternates(locale, "/find-a-date") };
}

export default async function FindADatePage() {
  return <UseCasePage content={PAGES[await getLocale()].content} />;
}
