import type { Locale } from "./config";

// The built-in templates (src/lib/starters.ts) in the other languages.
// `options` replaces the text options' titles (or image captions) in order;
// dates, times and places stay as they are.

export type StarterText = {
  name: string;
  blurb: string;
  title?: string;
  description?: string;
  options?: string[];
};

type StarterTexts = Record<string, StarterText>;

const nl: StarterTexts = {
  dinner: {
    name: "Wat eten we vanavond",
    blurb: "Pizza of sushi? Rangschik de soorten eten en laat de runoff beslissen.",
    title: "Wat eten we vanavond?",
    description: "Zet ze in volgorde, je favoriet eerst.",
    options: ["Pizza", "Sushi", "Thais", "Burgers", "Indisch", "Mexicaans"],
  },
  restaurant: {
    name: "Kies een restaurant",
    blurb: "Zoek de zaken in je buurt op de kaart, en iedereen rangschikt ze.",
    title: "Waar gaan we eten?",
  },
  pizza: {
    name: "Pizzabestelling",
    blurb: "Swipe door het menu, zodat je weet wat je voor iedereen bestelt.",
    title: "Welke pizza’s bestellen we?",
    description: "Swipe naar rechts op elke pizza die je zou eten.",
    options: ["Margherita", "Pepperoni", "Quattro formaggi", "Funghi", "Diavola", "Hawaï", "Vegetariana"],
  },
  date: {
    name: "Kies een datum",
    blurb: "De volgende twee weekends. Iedereen zegt ja, misschien of nee tegen elke dag.",
    title: "Welke dag past jou?",
    description: "Zeg voor elke dag of je kunt. De dag waarop de meeste mensen kunnen, wint.",
  },
  time: {
    name: "Hoe laat",
    blurb: "De dag ligt vast. Zoek nu het uur dat de meeste mensen past.",
    title: "Hoe laat past het jou?",
    description: "Vink elk uur aan waarop je erbij kunt zijn.",
  },
  weekend: {
    name: "Weekendplannen",
    blurb: "Snel ja of nee swipen op wat je dit weekend samen doet.",
    title: "Wat doen we dit weekend?",
    description: "Swipe naar rechts op alles waar je zin in hebt.",
    options: ["Cinema", "Gaan wandelen", "Gezelschapsspellen thuis", "Museum", "Brunch", "Bowling"],
  },
  trip: {
    name: "Vakantie",
    blurb: "Geef elke soort reis een score, zodat je ziet wat de hele groep leuk vindt.",
    title: "Wat voor reis maken we?",
    description: "Geef elke optie 1 tot 5 sterren.",
    options: ["Citytrip", "Strand", "Bergen", "Roadtrip", "Hutje in het bos", "Festival"],
  },
  movie: {
    name: "Filmavond",
    blurb: "Spreek eerst het soort film af, en kies dan samen de titel.",
    title: "Wat voor film kijken we?",
    description: "Zet ze in volgorde, je favoriet eerst.",
    options: ["Komedie", "Actie", "Thriller", "Horror", "Romcom", "Animatie", "Documentaire"],
  },
  games: {
    name: "Spelletjesavond",
    blurb: "Swipe op de spellen, zodat je weet welke dozen je meebrengt.",
    title: "Wat spelen we op de spelletjesavond?",
    description: "Swipe naar rechts op elk spel dat je zou spelen.",
    options: ["Codenames", "Catan", "Ticket to Ride", "Poker", "Exploding Kittens", "Mario Kart"],
  },
  meeting: {
    name: "Vergadermoment",
    blurb: "Vind het moment op de werkdag dat het grootste deel van het team past.",
    title: "Wanneer vergaderen we?",
    description: "Vink elk moment aan waarop je vrij bent.",
  },
  outing: {
    name: "Teamuitje",
    blurb: "Rangschik de ideeën voor de volgende teamdag.",
    title: "Wat doen we als teamuitje?",
    description: "Zet ze in volgorde, je favoriet eerst.",
    options: ["Escape room", "Kookworkshop", "Karaoke", "Karting", "Boottocht", "Picknick in het park"],
  },
  design: {
    name: "Kies een ontwerp",
    blurb: "Logo’s, outfits of verfkleuren. Voeg je afbeeldingen toe en iedereen geeft een score.",
    title: "Welk ontwerp vind je het mooist?",
    description: "Geef elk ontwerp 1 tot 5 sterren.",
    options: ["Ontwerp A", "Ontwerp B", "Ontwerp C"],
  },
  ranked: {
    name: "Rangschikken",
    blurb: "Je eigen vraag en opties, gerangschikt met een instant runoff.",
    description: "Sleep de opties in jouw volgorde, je favoriet eerst.",
  },
};

const fr: StarterTexts = {
  dinner: {
    name: "On mange quoi ce soir",
    blurb: "Pizza ou sushi ? Classez les types de cuisine et laissez le second tour trancher.",
    title: "On mange quoi ce soir ?",
    description: "Classez-les, votre préféré en premier.",
    options: ["Pizza", "Sushi", "Thaï", "Burgers", "Indien", "Mexicain"],
  },
  restaurant: {
    name: "Choisir un restaurant",
    blurb: "Trouvez les adresses près de chez vous sur la carte, et chacun les classe.",
    title: "Où va-t-on manger ?",
  },
  pizza: {
    name: "Commande de pizzas",
    blurb: "Swipez le menu pour savoir quoi commander pour tout le monde.",
    title: "Quelles pizzas commande-t-on ?",
    description: "Swipez à droite chaque pizza que vous mangeriez.",
    options: ["Margherita", "Pepperoni", "Quattro formaggi", "Funghi", "Diavola", "Hawaïenne", "Vegetariana"],
  },
  date: {
    name: "Choisir une date",
    blurb: "Les deux prochains week-ends. Chacun répond oui, si besoin ou non pour chaque jour.",
    title: "Quel jour vous convient ?",
    description: "Dites pour chaque jour si vous êtes disponible. Le jour où le plus de monde peut venir gagne.",
  },
  time: {
    name: "À quelle heure",
    blurb: "Le jour est fixé. Trouvez maintenant l’heure qui convient au plus grand nombre.",
    title: "Quelle heure vous convient ?",
    description: "Cochez chaque heure où vous pourriez être là.",
  },
  weekend: {
    name: "Programme du week-end",
    blurb: "Des swipes rapides, oui ou non, sur ce que vous ferez ensemble ce week-end.",
    title: "Que fait-on ce week-end ?",
    description: "Swipez à droite tout ce qui vous tente.",
    options: ["Cinéma", "Une randonnée", "Jeux de société à la maison", "Musée", "Brunch", "Bowling"],
  },
  trip: {
    name: "Vacances",
    blurb: "Notez chaque type de voyage pour voir ce qui plaît à tout le groupe.",
    title: "Quel genre de voyage fait-on ?",
    description: "Donnez de 1 à 5 étoiles à chaque option.",
    options: ["City trip", "Plage", "Montagne", "Road trip", "Cabane dans les bois", "Festival"],
  },
  movie: {
    name: "Soirée film",
    blurb: "Mettez-vous d’accord sur le genre de film, puis choisissez le titre ensemble.",
    title: "Quel genre de film regarde-t-on ?",
    description: "Classez-les, votre préféré en premier.",
    options: ["Comédie", "Action", "Thriller", "Horreur", "Comédie romantique", "Animation", "Documentaire"],
  },
  games: {
    name: "Soirée jeux",
    blurb: "Swipez les jeux pour savoir quelles boîtes apporter.",
    title: "À quoi joue-t-on à la soirée jeux ?",
    description: "Swipez à droite chaque jeu auquel vous joueriez.",
    options: ["Codenames", "Catan", "Les Aventuriers du Rail", "Poker", "Exploding Kittens", "Mario Kart"],
  },
  meeting: {
    name: "Heure de réunion",
    blurb: "Trouvez le créneau de la journée qui convient au plus grand nombre de l’équipe.",
    title: "Quand se réunit-on ?",
    description: "Cochez chaque créneau où vous êtes libre.",
  },
  outing: {
    name: "Sortie d’équipe",
    blurb: "Classez les idées pour la prochaine journée d’équipe.",
    title: "Que fait-on pour la sortie d’équipe ?",
    description: "Classez-les, votre préféré en premier.",
    options: ["Escape game", "Cours de cuisine", "Karaoké", "Karting", "Balade en bateau", "Pique-nique au parc"],
  },
  design: {
    name: "Choisir un design",
    blurb: "Logos, tenues ou couleurs de peinture. Ajoutez vos images et chacun les note.",
    title: "Quel design préférez-vous ?",
    description: "Donnez de 1 à 5 étoiles à chaque design.",
    options: ["Design A", "Design B", "Design C"],
  },
  ranked: {
    name: "Vote par classement",
    blurb: "Votre propre question et vos options, classées avec un second tour instantané.",
    description: "Faites glisser les options dans votre ordre, votre préférée en premier.",
  },
};

const TEXTS: Partial<Record<Locale, StarterTexts>> = { nl, fr };

export function starterText(locale: Locale, id: string): StarterText | undefined {
  return TEXTS[locale]?.[id];
}
