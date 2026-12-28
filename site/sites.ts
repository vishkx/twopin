/** The sample sites, and what their pretend backends answer. No AI key needed. */
export interface Site {
  label: string;
  name: string;
  accent: string;
  greeting: string;
  title: string;
  text: string;
  links: [string, string];
  /** The first is asked by itself when the demo starts */
  questions: [string, string];
  answers: [RegExp, string][];
}

export const COLOURS = {
  Forest: "#1f5144",
  Graphite: "#1d1d1f",
  Midnight: "#27408b",
  Plum: "#6d2e5b",
  Copper: "#a5522f",
};

/** Lighter partners for the pictures further down */
export const WASHES: Record<string, string> = {
  [COLOURS.Forest]: "#cfe0c8",
  [COLOURS.Graphite]: "#dfdfe3",
  [COLOURS.Midnight]: "#f3bba6",
  [COLOURS.Plum]: "#f7b9c9",
  [COLOURS.Copper]: "#f2cdb4",
};

/** The first one is shown first: index.html and style.css start with its settings */
export const SITES: Record<string, Site> = {
  hotel: {
    label: "Hotel",
    name: "Casa Maré",
    accent: COLOURS.Midnight,
    greeting: "Good evening. How can we help?",
    title: "Rooms above the sea",
    text: "Eleven rooms, one long table and the tide.",
    links: ["Rooms", "Dinner"],
    questions: ["Can I check in late?", "Is breakfast included?"],
    answers: [
      [/late|check/i, "Of course. Reception closes at 22:00, and after that:\n\n1. Use the **blue side door**\n2. Type the code from your email\n3. Your key is on the hall table\n\nWe'll leave a light on."],
      [/breakfast|eat|food/i, "It is, from **7:30 to 11:00** on the terrace. Tell us the night before if you'd like it earlier."],
    ],
  },
  bikes: {
    label: "Bike shop",
    name: "Halden Cycles",
    accent: COLOURS.Forest,
    greeting: "Hi. What needs fixing?",
    title: "Fixed while you wait",
    text: "Walk in with a flat, ride out in twenty minutes.",
    links: ["Repairs", "Bikes"],
    questions: ["What does a repair cost?", "How long does it take?"],
    answers: [
      [/cost|price|much/i, "Here are the usual ones:\n\n| Repair | Price |\n|---|---|\n| Flat tyre | €15 |\n| Brake pads | €25 |\n| Full service | €80 |"],
      [/long|time|when/i, "A **flat** takes about 20 minutes. A **full service** takes a day:\n\n1. Drop it off before 10:00\n2. We check brakes, gears and wheels\n3. Pick it up after 17:00"],
    ],
  },
  records: {
    label: "Record shop",
    name: "Nightjar Records",
    accent: COLOURS.Plum,
    greeting: "What are you listening to?",
    title: "Loud, used and loved",
    text: "Nine thousand records and one very patient cat.",
    links: ["New in", "Sell"],
    questions: ["Do you buy old records?", "Can I listen first?"],
    answers: [
      [/buy|sell/i, "Yes, every day until 18:00. We look for:\n\n- **Soul and funk** from before 1980\n- **Jazz** on the original label\n- **Punk** singles in any state\n\nBring up to 50 and we'll price them while you browse."],
      [/listen|play|hear/i, "Please do. There are **three decks** by the window, and you can keep one for half an hour."],
    ],
  },
  pottery: {
    label: "Pottery studio",
    name: "Kiln Street",
    accent: COLOURS.Copper,
    greeting: "Hello. Ready to get muddy?",
    title: "Throw your first pot",
    text: "Evening classes for people who have never tried.",
    links: ["Classes", "Shop"],
    questions: ["Which class is for beginners?", "When can I collect my pot?"],
    answers: [
      [/beginner|class|first/i, "Start with one of these:\n\n| Class | Day |\n|---|---|\n| First bowl | Tuesday |\n| Mugs | Thursday |\n| Open wheel | Saturday |\n\nClay and apron are included."],
      [/collect|when|long|ready/i, "About **three weeks**. It dries, goes in the kiln, gets its glaze, then goes in again."],
    ],
  },
};

const OTHER =
  "This is a sample reply, so the demo works without an AI key. On your site, **your own backend** answers here.";

export const answer = (site: Site, question: string) =>
  site.answers.find(([about]) => about.test(question))?.[1] ?? OTHER;
