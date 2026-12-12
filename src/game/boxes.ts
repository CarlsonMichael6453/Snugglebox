import { BOX_COST, DUPE_STARDUST, SPARKLE_DUST, type Tier } from "@/config";

export type BoxId = "classic" | "bakery" | "starlight" | "golden";

export type BoxRate = { tier: Tier; chance: number };

export type BoxDef = {
  id: BoxId;
  name: string;
  /** Short name for the box picker. */
  short: string;
  cost: number;
  rates: BoxRate[];
  /**
   * Pal ids this box can drop. Null means every pal. A tier with no pal in the
   * pool falls through to the nearest tier that has one, so a listed chance
   * never points at an empty shelf.
   */
  pool: readonly string[] | null;
  blurb: string;
  /** The 4-hour free box applies to this one. */
  freeEveryCooldown: boolean;
  /** Day-7 streak tickets open this one without stardust. */
  takesGoldenTicket: boolean;
};

/** Sweet, cozy, bakery-counter pals. One of each rarity so the posted odds are real. */
export const BAKERY_POOL = [
  "mochi-bun",
  "toastie",
  "pancake-the-otter",
  "miso",
  "crumble",
  "hedgy-spud",
  "nibbles",
  "button",
  "marsh-mellow",
  "sorbet",
  "teacup-owl",
  "bramble-bear",
  "shroomkin",
  "goldie-dragonling",
] as const;

/** Celestial and magical pals. The odds lean away from common. */
export const STARLIGHT_POOL = [
  "nibbles",
  "drizzle",
  "teacup-owl",
  "lumi",
  "cloudpaw",
  "frostfluff",
  "glimmerpup",
  "fennix",
  "nebby",
  "celeste",
  "goldie-dragonling",
] as const;

export const GOLDEN_RATES: BoxRate[] = [
  { tier: "common", chance: 0 },
  { tier: "rare", chance: 0.55 },
  { tier: "epic", chance: 0.35 },
  { tier: "legendary", chance: 0.1 },
];

/** Rare-leaning, and still under the box price when every pal is a duplicate. */
export const STARLIGHT_RATES: BoxRate[] = [
  { tier: "common", chance: 0.22 },
  { tier: "rare", chance: 0.48 },
  { tier: "epic", chance: 0.24 },
  { tier: "legendary", chance: 0.06 },
];

export const CLASSIC_RATES: BoxRate[] = [
  { tier: "common", chance: 0.6 },
  { tier: "rare", chance: 0.28 },
  { tier: "epic", chance: 0.1 },
  { tier: "legendary", chance: 0.02 },
];

export const BOXES: BoxDef[] = [
  {
    id: "classic",
    name: "Classic Box",
    short: "Classic",
    cost: BOX_COST,
    rates: CLASSIC_RATES,
    pool: null,
    blurb: "Every pal. A free one every 4 hours.",
    freeEveryCooldown: true,
    takesGoldenTicket: false,
  },
  {
    id: "bakery",
    name: "Bakery & Sweet Box",
    short: "Bakery",
    cost: 120,
    rates: CLASSIC_RATES,
    pool: BAKERY_POOL,
    blurb: "Mochi, toast, pancakes, and other cozy sweets.",
    freeEveryCooldown: false,
    takesGoldenTicket: false,
  },
  {
    id: "starlight",
    name: "Starlight Box",
    short: "Starlight",
    cost: 150,
    rates: STARLIGHT_RATES,
    pool: STARLIGHT_POOL,
    blurb: "Moon moths, nebula pals, and other night-sky friends.",
    freeEveryCooldown: false,
    takesGoldenTicket: false,
  },
  {
    id: "golden",
    name: "Golden Box",
    short: "Golden",
    cost: 250,
    rates: GOLDEN_RATES,
    pool: null,
    blurb: "Every pal, with the commons left out and the sparkle turned up.",
    freeEveryCooldown: false,
    takesGoldenTicket: true,
  },
];

export function boxById(id: string | undefined): BoxDef {
  return BOXES.find((box) => box.id === id) ?? BOXES[0];
}

export function isBoxId(id: string): id is BoxId {
  return BOXES.some((box) => box.id === id);
}

/** Average stardust a box pays back when every pal is already a duplicate. */
export function duplicateReturn(rates: BoxRate[]): number {
  return SPARKLE_DUST + rates.reduce((sum, rate) => sum + rate.chance * DUPE_STARDUST[rate.tier], 0);
}
