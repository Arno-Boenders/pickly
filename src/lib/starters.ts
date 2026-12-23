import type { OptionKind } from "@/lib/types";
import type { OptionInput, PollTemplateInput } from "@/lib/schemas";
import type { Locale } from "@/lib/i18n/config";
import { starterText } from "@/lib/i18n/starters";

/**
 * Built-in templates that `/create?starter=<id>` opens pre-filled: listed on
 * `/templates` and linked from the use-case landing pages. Only Pickly adds
 * them; people can't publish their own yet. Most come with options filled in.
 * Image ones leave the pictures for the creator, and place ones are blank
 * because the right restaurant depends on where the group is. So not every
 * starter passes `pollTemplateSchema`, and none need to: the form only reads
 * them as a starting point.
 */
export const STARTERS = {
  dinner: {
    name: "What to eat tonight",
    blurb: "Pizza or sushi? Rank the kinds of food and let the runoff settle it.",
    template: {
      title: "What should we eat tonight?",
      description: "Put them in order, favourite first.",
      pollType: "ranked",
      options: texts("Pizza", "Sushi", "Thai", "Burgers", "Indian", "Mexican"),
    },
  },
  restaurant: {
    name: "Pick a restaurant",
    blurb: "Find the places near you on the map, and everyone ranks them.",
    template: {
      title: "Where should we eat?",
      pollType: "ranked",
      options: blanks({ kind: "place", title: "", address: undefined, url: undefined }),
    },
  },
  pizza: {
    name: "Pizza order",
    blurb: "Swipe through the menu so you know what to order for everyone.",
    template: {
      title: "Which pizzas should we order?",
      description: "Swipe right on every pizza you'd eat.",
      pollType: "swipe",
      options: texts("Margherita", "Pepperoni", "Quattro formaggi", "Funghi", "Diavola", "Hawaiian", "Vegetariana"),
    },
  },
  date: {
    name: "Pick a date",
    blurb: "The next two weekends. Everyone says yes, if need be, or no to each day.",
    template: (today) => ({
      title: "Which day works for you?",
      description: "Say for each day whether you can make it. The day the most people can make wins.",
      pollType: "availability",
      // Fridays, Saturdays and Sundays.
      options: upcomingDays(today, [5, 6, 0], 6).map((date) => ({
        kind: "date",
        date,
        time: undefined,
        note: undefined,
      })),
    }),
  },
  time: {
    name: "What time",
    blurb: "The day is settled. Now find the time that suits the most people.",
    template: {
      title: "What time works for you?",
      description: "Tick every time you could be there.",
      pollType: "multi",
      options: times("18:00", "18:30", "19:00", "19:30", "20:00"),
    },
  },
  weekend: {
    name: "Weekend plans",
    blurb: "Quick yes-or-no swipes on what to do together this weekend.",
    template: {
      title: "What should we do this weekend?",
      description: "Swipe right on everything you'd be up for.",
      pollType: "swipe",
      options: texts("Cinema", "Go for a hike", "Board games at home", "Museum", "Brunch", "Bowling"),
    },
  },
  trip: {
    name: "Holiday",
    blurb: "Rate each kind of trip so you can see what the whole group likes.",
    template: {
      title: "What kind of trip should we take?",
      description: "Give every option 1 to 5 stars.",
      pollType: "score",
      options: texts("City break", "Beach", "Mountains", "Road trip", "Cabin in the woods", "Festival"),
    },
  },
  movie: {
    name: "Movie night",
    blurb: "Agree on the kind of film first, then pick the title together.",
    template: {
      title: "What kind of film should we watch?",
      description: "Put them in order, favourite first.",
      pollType: "ranked",
      options: texts("Comedy", "Action", "Thriller", "Horror", "Romcom", "Animation", "Documentary"),
    },
  },
  games: {
    name: "Game night",
    blurb: "Swipe on the games, so you know which boxes to bring.",
    template: {
      title: "What should we play on game night?",
      description: "Swipe right on every game you'd play.",
      pollType: "swipe",
      options: texts("Codenames", "Catan", "Ticket to Ride", "Poker", "Exploding Kittens", "Mario Kart"),
    },
  },
  meeting: {
    name: "Meeting time",
    blurb: "Find the slot in the working day that suits the most of the team.",
    template: {
      title: "When should we meet?",
      description: "Tick every time you're free.",
      pollType: "multi",
      options: times("09:30", "10:00", "11:00", "13:30", "15:00", "16:00"),
    },
  },
  outing: {
    name: "Team outing",
    blurb: "Rank the ideas for the next team day out.",
    template: {
      title: "What should we do for the team outing?",
      description: "Put them in order, favourite first.",
      pollType: "ranked",
      options: texts("Escape room", "Cooking class", "Karaoke", "Go-karting", "Boat tour", "Picnic in the park"),
    },
  },
  design: {
    name: "Pick a design",
    blurb: "Logos, outfits or paint colours. Add your pictures and everyone rates them.",
    template: {
      title: "Which design do you like best?",
      description: "Give every design 1 to 5 stars.",
      pollType: "score",
      // Captions only: the creator adds the pictures.
      options: ["Design A", "Design B", "Design C"].map((title) => ({ kind: "image", imageUrl: "", title })),
    },
  },
  ranked: {
    name: "Ranked choice",
    blurb: "Your own question and options, ranked with an instant runoff.",
    template: {
      title: "",
      description: "Drag the options into your order, favourite first.",
      pollType: "ranked",
      options: blanks({ kind: "text", title: "", url: undefined, imageUrl: undefined, price: undefined }),
    },
  },
} satisfies Record<string, Starter>;

export type StarterId = keyof typeof STARTERS;

/** How `/templates` groups the starters. The blank `ranked` one isn't listed. */
export const STARTER_GROUPS: { key: "food" | "plans" | "fun" | "work"; ids: StarterId[] }[] = [
  { key: "food", ids: ["dinner", "restaurant", "pizza"] },
  { key: "plans", ids: ["date", "time", "weekend"] },
  { key: "fun", ids: ["trip", "movie", "games"] },
  { key: "work", ids: ["meeting", "outing", "design"] },
];

type Starter = {
  /** What the template is called on `/templates` and the create page. */
  name: string;
  blurb: string;
  /** A function when the options depend on today's date. */
  template: StarterTemplate | ((today: Date) => StarterTemplate);
};

/** A template where everything past the question, style and options is optional. */
type StarterTemplate = Pick<PollTemplateInput, "title" | "pollType" | "options"> &
  Partial<PollTemplateInput>;

export type ResolvedStarter = {
  id: StarterId;
  name: string;
  blurb: string;
  /** The kind every option has. */
  kind: OptionKind;
  /** Whether the options still need filling in. */
  blank: boolean;
  /** Whether the options depend on today's date, so a prerendered page has
   * to work them out in the browser. */
  dated: boolean;
  template: PollTemplateInput;
};

export function getStarter(id: string | null, today = new Date(), locale: Locale = "en"): ResolvedStarter | null {
  if (!id || !Object.hasOwn(STARTERS, id)) return null;
  const starter: Starter = STARTERS[id as StarterId];
  const english = typeof starter.template === "function" ? starter.template(today) : starter.template;
  const text = starterText(locale, id);
  const template = text ? translateTemplate(english, text) : english;
  const kind = template.options[0].kind;
  return {
    id: id as StarterId,
    name: text?.name ?? starter.name,
    blurb: text?.blurb ?? starter.blurb,
    kind,
    blank: kind === "place" || template.options.every((o) => "title" in o && !o.title),
    dated: typeof starter.template === "function",
    template: {
      description: undefined,
      maxSelections: null,
      allowVoterEmails: false,
      allowSuggestions: false,
      // Left for the creator to choose, like every new poll.
      showVoters: null,
      voterNames: [],
      ...template,
    },
  };
}

/** The template with another language's question, details and option names. */
function translateTemplate(template: StarterTemplate, text: NonNullable<ReturnType<typeof starterText>>): StarterTemplate {
  return {
    ...template,
    title: text.title ?? template.title,
    description: text.description ?? template.description,
    options: template.options.map((option, i) => {
      const title = text.options?.[i];
      return title !== undefined && (option.kind === "text" || option.kind === "image") ? { ...option, title } : option;
    }),
  };
}

/** Three empty rows of one kind: the form drops blank rows on submit. */
function blanks(option: OptionInput): OptionInput[] {
  return [option, option, option];
}

function texts(...titles: string[]): OptionInput[] {
  return titles.map((title) => ({ kind: "text", title, url: undefined, imageUrl: undefined, price: undefined }));
}

function times(...values: string[]): OptionInput[] {
  return values.map((time) => ({ kind: "time", time, note: undefined }));
}

/** The next `count` days after `today` (UTC) that fall on one of `weekdays`
 * (0 is Sunday), as YYYY-MM-DD. Starting tomorrow keeps them all in the
 * future wherever the creator is. */
function upcomingDays(today: Date, weekdays: number[], count: number): string[] {
  const days: string[] = [];
  const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  while (days.length < count) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (weekdays.includes(d.getUTCDay())) days.push(d.toISOString().slice(0, 10));
  }
  return days;
}
