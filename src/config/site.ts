/**
 * EVERYTHING YOU EDIT LIVES HERE: brand details, flavours and all page copy.
 *
 * A value of `null` means "not supplied yet". The page then shows a clearly
 * marked [placeholder] in its place, and `npm run build` lists what is missing.
 */

export type IngredientShape = "leaf" | "chilli" | "crystal" | "peppercorn" | "cube" | "drop";

export type Flavour = {
  name: string;
  /** One short line shown under the flavour name. */
  note: string;
  /** Main pouch colour. */
  pouch: string;
  /** Second pouch colour, used for the wave at the bottom and the badge. */
  accent: string;
  /** Tint of the studio light behind the pouch. Keep it pale. */
  light: string;
  /** Little 3D ingredient that orbits the pouch, and its colour. */
  ingredient: { shape: IngredientShape; colour: string };
};

const text = (v: string | null) => v;

export const brand = {
  name: "Nu Creations",
  domain: "nucreations.co.in",
  url: "https://nucreations.co.in",

  /* Contact options. Leave null to keep them off the page; fill one in and it appears by itself. */
  /** Country code + number, digits only. India example format: "91XXXXXXXXXX" */
  whatsapp: text(null),
  /** Message that is already typed when the visitor's WhatsApp opens. */
  whatsappMessage: "Hi Nu Creations! I'd like to know more about your makhana.",
  email: text(null),
  /** Handle without the @ */
  instagram: text(null),
  city: text(null),
  /** 14-digit licence number, once issued. */
  fssai: text(null),
};

/**
 * Leave this empty to show one pouch marked "Flavours coming soon".
 * Add entries and the page grows a flavour switcher by itself. Format:
 *
 *   {
 *     name: "Your flavour",
 *     note: "One short line about it.",
 *     pouch: "#2F6B4F", accent: "#0E2F27", light: "#E4F0DC",
 *     ingredient: { shape: "leaf", colour: "#4E9A55" },
 *   },
 */
export const flavours: Flavour[] = [];

export const copy = {
  meta: {
    title: "Nu Creations | Makhana, from pond to pop",
    description:
      "Nu Creations is a new Indian snack brand, starting with crunchy popped makhana (fox nuts). See how a pond seed becomes a snack.",
  },
  cta: "Chat on WhatsApp",
  hero: {
    headline: "Makhana, from pond to pop.",
    intro: "We're a new Indian snack brand, and we're starting with one good thing: crunchy popped lotus seeds.",
    hint: "Scroll to dive in",
  },
  dive: {
    title: "It starts in the mud.",
    body: [
      "Makhana is the seed of a water lily that grows in still ponds.",
      "The seeds are small, dark and hard. They sink to the bottom, where they are gathered, cleaned and dried.",
    ],
  },
  pop: {
    heat: "Then comes the heat.",
    heatNote: "The dry seeds are roasted until the shell can't hold on.",
    wait: "Wait for it…",
    pop: "Pop!",
    popNote: "Hard, dark seed out. Soft, white makhana in.",
  },
  product: {
    title: "Meet our makhana.",
    body: "Popped lotus seeds in a pouch, ready for your hand.",
    soon: "Flavours coming soon",
    soonNote: "They're not final yet.",
    choose: "Pick a flavour",
    drag: "Drag the pouch to turn it",
  },
  why: {
    title: "Why makhana?",
    points: [
      { title: "It's a seed that popped.", body: "Not a grain and not a chip. Just a seed, some heat and good timing." },
      { title: "Light, then crunchy.", body: "It weighs almost nothing in your palm. Then you bite." },
      { title: "An old Indian favourite.", body: "Homes across India were snacking on it long before we came along." },
      { title: "Good with chai.", body: "Also good on trains, in tiffins and halfway through a film." },
    ],
  },
  about: {
    title: "We're just getting started.",
    /** {city} is replaced with the city above. */
    body: [
      "Nu Creations is a new brand from {city}. We don't have a long history or a full shelf to show you. We have makhana, and we want to get it right.",
    ],
    sign: "The Nu Creations team",
  },
  contact: {
    title: "Say hello.",
    body: "Want to try our makhana, stock it, or ask us something? Send a message.",
    hint: "Go on, flick the makhana",
  },
  /** Last section while no contact option is filled in. */
  closing: {
    title: "Grab a handful.",
    body: "They're only pixels for now, but go on, flick a few.",
  },
};

export const hasContact = Boolean(brand.whatsapp || brand.email || brand.instagram);

export const waLink = (extra?: string) =>
  brand.whatsapp
    ? `https://wa.me/${brand.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(extra ?? brand.whatsappMessage)}`
    : null;
