import type { Tier } from "@/config";

export type Creature = {
  id: string;
  name: string;
  tier: Tier;
  description: string;
};

export type MochiColor = {
  id: string;
  name: string;
  /** Rainbow, Midnight, and Sakura are the rare colors of an otherwise common bun. */
  rare: boolean;
};

export const MOCHI_ID = "mochi-bun";

/**
 * Old creature ids mapped to their current ids, so saved collections keep the
 * friend after a rename. Never remove an entry; saves on phones can be old.
 */
export const RENAMED_CREATURES: Record<string, string> = {
  "squishmallow-seal": "roly-seal",
};

export function currentCreatureId(id: string): string {
  return RENAMED_CREATURES[id] ?? id;
}

export const CREATURES: Creature[] = [
  {
    id: "mochi-bun",
    name: "Mochi Bun",
    tier: "common",
    description: "A squishy rice-cake bun who believes every problem is just under-hugged.",
  },
  {
    id: "pip-the-puffling",
    name: "Pip the Puffling",
    tier: "common",
    description: "A puffin chick who practices flying by flapping very seriously.",
  },
  {
    id: "toastie",
    name: "Toastie",
    tier: "common",
    description: "A corgi loaf, warm in the middle and always ready to be a pillow.",
  },
  {
    id: "hedgy-spud",
    name: "Hedgy Spud",
    tier: "common",
    description: "A hedgehog who curls into a perfect little potato when things get too exciting.",
  },
  {
    id: "waddlebean",
    name: "Waddlebean",
    tier: "common",
    description: "A penguin in an eggshell hat they have never once explained.",
  },
  {
    id: "nibbles",
    name: "Nibbles",
    tier: "common",
    description: "A hamster with star-stuffed cheeks, saving sparkles for later.",
  },
  {
    id: "puddle-frog",
    name: "Puddle Frog",
    tier: "common",
    description: "Carries a lily-pad umbrella and is never surprised by drizzle.",
  },
  {
    id: "pancake-the-otter",
    name: "Pancake the Otter",
    tier: "common",
    description: "A little otter who floats belly-up and never lets go of their favorite pebble.",
  },
  {
    id: "pom-pom",
    name: "Pom Pom",
    tier: "common",
    description: "A living yarn ball who unravels when excited and rewinds when calm.",
  },
  {
    id: "button",
    name: "Button",
    tier: "common",
    description: "A round little lamb in a too-big cardigan who counts hugs instead of sheep.",
  },
  {
    id: "crumble",
    name: "Crumble",
    tier: "common",
    description: "A biscuit-brown kitten who leaves a trail of crumbs and absolutely no regrets.",
  },
  {
    id: "miso",
    name: "Miso",
    tier: "common",
    description: "A round cream shiba pup who is still dreaming about the nap they just woke up from.",
  },
  {
    id: "snorfle",
    name: "Snorfle",
    tier: "rare",
    description: "A fluffy piglet whose snorfles come out as tiny puffs of glitter.",
  },
  {
    id: "mossling",
    name: "Mossling",
    tier: "rare",
    description: "A sleepy sloth in a coat of moss and flowers, growing at the speed of naps.",
  },
  {
    id: "bubbles-the-axolotl",
    name: "Bubbles the Axolotl",
    tier: "rare",
    description: "Blows blush-pink bubbles whenever a feeling gets too big.",
  },
  {
    id: "drizzle",
    name: "Drizzle",
    tier: "rare",
    description: "A duckling with a pet raincloud that only drizzles glitter, and only a little.",
  },
  {
    id: "bramble-bear",
    name: "Bramble Bear",
    tier: "rare",
    description: "A berry-stained bear who can't pass a bramble bush without a snack.",
  },
  {
    id: "teacup-owl",
    name: "Teacup Owl",
    tier: "rare",
    description: "Small enough to nap in a teacup, with eyes like two full moons.",
  },
  {
    id: "roly-seal",
    name: "Roly Seal",
    tier: "rare",
    description: "So round they gave up waddling and took up gentle rolling.",
  },
  {
    id: "marsh-mellow",
    name: "Marsh Mellow",
    tier: "rare",
    description: "A very mellow capybara who soaks in a warm spring until every worry floats away.",
  },
  {
    id: "guppy",
    name: "Guppy",
    tier: "rare",
    description: "A tiny goldfish in a bubble helmet, exploring the whole wide puddle.",
  },
  {
    id: "sorbet",
    name: "Sorbet",
    tier: "rare",
    description: "A mint-green frog wearing a raspberry as a hat, because every outfit needs a little fruit.",
  },
  {
    id: "cloudpaw",
    name: "Cloudpaw",
    tier: "epic",
    description: "A cloud kitten whose paws leave foggy little prints behind.",
  },
  {
    id: "fennix",
    name: "Fennix",
    tier: "epic",
    description: "A little fox whose ears flicker like candleflames but never burn a thing.",
  },
  {
    id: "lumi",
    name: "Lumi",
    tier: "epic",
    description: "A moon-moth who glows softly, but only after bedtime.",
  },
  {
    id: "frostfluff",
    name: "Frostfluff",
    tier: "epic",
    description: "A snowy fox kit who leaves tiny snowflakes everywhere they pounce.",
  },
  {
    id: "shroomkin",
    name: "Shroomkin",
    tier: "epic",
    description: "A mushroom sprite whose cap is dotted like a night of fireflies.",
  },
  {
    id: "glimmerpup",
    name: "Glimmerpup",
    tier: "epic",
    description: "A puppy who leaves a trail of glimmer and has very good intentions.",
  },
  {
    id: "velveteen",
    name: "Velveteen",
    tier: "epic",
    description: "A velvet bunny so soft that dust motes land on her just to rest.",
  },
  {
    id: "juniper",
    name: "Juniper",
    tier: "epic",
    description: "A moss-green fawn whose antlers are still sprouts, with berry freckles saved up for jam.",
  },
  {
    id: "nebby",
    name: "Nebby",
    tier: "legendary",
    description: "A cosmic cat with a galaxy in their fur and a comet for a tail.",
  },
  {
    id: "goldie-dragonling",
    name: "Goldie Dragonling",
    tier: "legendary",
    description: "A sunshine dragonling who hoards giggles instead of gold.",
  },
  {
    id: "celeste",
    name: "Celeste",
    tier: "legendary",
    description: "A navy owl who carries a whole nebula in her belly and a crescent moon in her hair.",
  },
];

export const MOCHI_COLORS: MochiColor[] = [
  { id: "vanilla", name: "Vanilla", rare: false },
  { id: "strawberry", name: "Strawberry", rare: false },
  { id: "matcha", name: "Matcha", rare: false },
  { id: "taro", name: "Taro", rare: false },
  { id: "mango", name: "Mango", rare: false },
  { id: "sky", name: "Sky", rare: false },
  { id: "chocolate", name: "Chocolate", rare: false },
  { id: "black-sesame", name: "Black Sesame", rare: false },
  { id: "peach", name: "Peach", rare: false },
  { id: "mint", name: "Mint", rare: false },
  { id: "lavender", name: "Lavender", rare: false },
  { id: "caramel", name: "Caramel", rare: false },
  { id: "cotton-candy", name: "Cotton Candy", rare: false },
  { id: "lemon", name: "Lemon", rare: false },
  { id: "coral", name: "Coral", rare: false },
  { id: "cloudy", name: "Cloudy", rare: false },
  { id: "cookie-dough", name: "Cookie Dough", rare: false },
  { id: "rainbow", name: "Rainbow", rare: true },
  { id: "midnight", name: "Midnight", rare: true },
  { id: "sakura", name: "Sakura", rare: true },
];

export function creatureById(id: string): Creature | undefined {
  return CREATURES.find((creature) => creature.id === id);
}

export function mochiById(id: string): MochiColor | undefined {
  return MOCHI_COLORS.find((color) => color.id === id);
}

export function creaturesInTier(tier: Tier): Creature[] {
  return CREATURES.filter((creature) => creature.tier === tier);
}
