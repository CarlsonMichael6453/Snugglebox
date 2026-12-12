/**
 * Working title. Alternate name: "Boxie Buddies".
 * Change this one constant to rename the game in the interface.
 */
export const GAME_NAME = "FuzPalz";

export const GAME_TAGLINE = "A little box. A new friend.";

export type Tier = "common" | "rare" | "epic" | "legendary";

export const TIERS: Tier[] = ["common", "rare", "epic", "legendary"];

/** Drop rates. Must add up to 1. Shown in the app. */
export const RATES: { tier: Tier; chance: number }[] = [
  { tier: "common", chance: 0.6 },
  { tier: "rare", chance: 0.28 },
  { tier: "epic", chance: 0.1 },
  { tier: "legendary", chance: 0.02 },
];

/** Pulls without an Epic or Legendary before the next one is guaranteed. */
export const PITY_THRESHOLD = 20;

/** When pity forces a high rarity, this is the chance it is Legendary instead of Epic. */
export const PITY_LEGENDARY_CHANCE = 0.18;

/**
 * Economy. A box should always cost a little more than it pays back on average,
 * even once every friend is a duplicate, or boxes become endless.
 * daysToFinishAlbum simulates a steady player (two free Classic boxes, the
 * daily streak, three opt-in bonus boxes, snuggles, goals, and Wish Craft)
 * and should finish the 62-collectible album in about 30 days. Re-run that
 * simulation after changing any number here.
 */
export const BOX_COST = 100;
export const STARTING_STARDUST = 140;
export const FREE_BOX_COOLDOWN_MS = 4 * 60 * 60 * 1000;

/**
 * Display name of the rare sparkle finish. Swap this one string when the
 * name is chosen; the 5% roll and the album rules stay put.
 */
export const SPECIAL_VARIANT_NAME = "Glimmer";

/** Chance a pull is also the sparkle finish. It never counts toward the album. */
export const GLIMMER_CHANCE = 0.05;

/**
 * Stardust that does not come out of a box. Each of these is capped per day
 * or paid once, so boxes still can't become endless: a gift once a calendar
 * day, a little dust for the first few snuggles of the day, and the one-time
 * goals in src/game/logic.ts.
 */
export const DAILY_GIFT = 18;
export const SNUGGLE_DUST = 5;
export const SNUGGLES_PER_DAY = 5;

/** A little dust on every open, so the box never feels empty-handed. */
export const SPARKLE_DUST = 4;
export const NEW_FRIEND_BONUS = 12;

export const DUPE_STARDUST: Record<Tier, number> = {
  common: 6,
  rare: 16,
  epic: 42,
  legendary: 110,
};

/** Weight of an ordinary Mochi color versus Rainbow, Midnight, and Sakura. */
export const MOCHI_COMMON_WEIGHT = 12;
export const MOCHI_RARE_WEIGHT = 3;

/**
 * Mochi color promise. If this many Mochi Buns minus one in a row bring colors the
 * player already has, the next Mochi Bun bakes a color they don't have yet.
 */
export const MOCHI_COLOR_PITY = 3;

export const TIER_LABEL: Record<Tier, string> = {
  common: "Common",
  rare: "Rare",
  epic: "Epic",
  legendary: "Legendary",
};

export const SAVE_KEY = "@snugglebox/save/v1";

/** Where the game lives on the web. Used when a player shares a friend. */
export const GAME_URL = "https://carlsonmichael6453.github.io/Snugglebox/";

/**
 * Where feedback and bug reports are addressed.
 * This is the only destination — the form builds a mailto link to it.
 */
export const FEEDBACK_EMAIL = "bykeh1sy@mail.grokbot.com";
