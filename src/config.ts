/**
 * Working title. Alternate name: "Boxie Buddies".
 * Change this one constant to rename the game in the interface.
 */
export const GAME_NAME = "Snugglebox";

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
 * even once every friend is a duplicate, or boxes become endless. Today an
 * all-duplicates box returns about ✦85 for a ✦100 box (see logic.test.ts).
 * Simulated pace with the daily gift, snuggles and goals (300 players each):
 * ~45 boxes in the first sitting; at 3 visits a day every friend in ~9 days
 * and a full album in ~5 weeks; at 1 visit a day every friend in ~2-3 weeks
 * and a full album in ~2 months. Re-run a simulation after changing any number here.
 */
export const BOX_COST = 100;
export const STARTING_STARDUST = 1100;
export const FREE_BOX_COOLDOWN_MS = 4 * 60 * 60 * 1000;

/**
 * Stardust that does not come out of a box. Each of these is capped per day
 * or paid once, so boxes still can't become endless: a gift once a calendar
 * day, a little dust for the first few snuggles of the day, and the one-time
 * goals in src/game/logic.ts.
 */
export const DAILY_GIFT = 100;
export const SNUGGLE_DUST = 5;
export const SNUGGLES_PER_DAY = 5;

/** A little dust on every open, so the box never feels empty-handed. */
export const SPARKLE_DUST = 20;
export const NEW_FRIEND_BONUS = 60;

export const DUPE_STARDUST: Record<Tier, number> = {
  common: 25,
  rare: 70,
  epic: 175,
  legendary: 475,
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
