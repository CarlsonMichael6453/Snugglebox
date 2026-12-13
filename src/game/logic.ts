import {
  DAILY_GIFT,
  DUPE_STARDUST,
  FREE_BOX_COOLDOWN_MS,
  MOCHI_COLOR_PITY,
  MOCHI_COMMON_WEIGHT,
  MOCHI_RARE_WEIGHT,
  NEW_FRIEND_BONUS,
  PITY_LEGENDARY_CHANCE,
  PITY_THRESHOLD,
  SNUGGLES_PER_DAY,
  SNUGGLE_DUST,
  SPARKLE_DUST,
  SPECIAL_VARIANT_NAME,
  STARTING_STARDUST,
  type Tier,
} from "@/config";
import {
  CREATURES,
  MOCHI_COLORS,
  MOCHI_ID,
  RENAMED_CREATURES,
  creatureById,
  creaturesInTier,
  currentCreatureId,
  mochiById,
  type MochiColor,
} from "@/data/creatures";
import { BOND_MAX, SHOP_ACCESSORIES, canWearAccessory, isWearable, shelfLimit } from "@/game/accessories";
import { boxById, isBoxId, type BoxDef, type BoxId, type BoxRate } from "@/game/boxes";
import {
  ALBUM_TOTAL,
  classicFlavor,
  glimmerKeyFor,
  isGlimmerKey,
  ownedCollectibles,
  rollFlavor,
  rollGlimmer,
  variantCraftCost,
} from "@/game/collectibles";
import { CLASSIC_VARIANT_ID, PAL_VARIANTS, variantById } from "@/data/variants";
import {
  BONUS_BOX_CAP,
  CLASSIC_MOCHI_ID,
  CRAFT_COST,
  ROOM_THEMES,
  isRoomId,
  type RoomId,
} from "@/game/shop";

export type Pose = 1 | 2;

export type CreatureProgress = {
  poses: Pose[];
  pulls: number;
};

export type RecentPull = {
  creatureId: string;
  pose: Pose;
  tier: Tier;
  mochiColorId?: string;
  at: number;
};

export type GameState = {
  stardust: number;
  pity: number;
  /** Mochi Buns in a row that brought a color the player already had. */
  mochiDry: number;
  totalPulls: number;
  lastFreeClaimAt: number | null;
  creatures: Record<string, CreatureProgress>;
  mochiColors: Record<string, number>;
  recent: RecentPull[];
  fresh: string[];
  soundOn: boolean;
  hapticsOn: boolean;
  /** The lullaby. Off until the player turns it on. */
  musicOn: boolean;
  /** Empty until the player finishes the welcome screen. */
  playerName: string;
  /** The calendar day (YYYY-MM-DD on this device) the daily gift was last collected. */
  lastGiftDay: string | null;
  /** The calendar day the snuggle count below belongs to. */
  snuggleDay: string | null;
  /** Snuggles that paid stardust on snuggleDay. */
  snugglesToday: number;
  /** Ids of the goals whose reward has been collected. */
  goalsClaimed: string[];
  /** The "keep your pals safe" tip has been opened or waved away. */
  backupTipSeen: boolean;
  /** Which box is sitting on the desk. */
  selectedBox: BoxId;
  /** Consecutive daily check-ins, counting the most recent one. */
  streak: number;
  /** Free Golden Boxes earned on day 7 of a streak. */
  goldenTickets: number;
  /** Friendship hearts per pal, from 1 to BOND_MAX. Missing means zero. */
  bonds: Record<string, number>;
  /** Accessory currently worn by a pal. */
  accessories: Record<string, string>;
  /** Favorite pals hanging out in the playroom, in order. */
  shelf: string[];
  /** Playroom backdrop. Cozy Living Room (id pastel) is always free. */
  room: RoomId;
  /** Paid room themes the player has unlocked. Pastel is not stored here. */
  rooms: string[];
  /** Shop cosmetics the player has bought. Any owned pal can wear them. */
  cosmetics: string[];
  /** Web preview of the one-time Cozy Supporter Pass. */
  cozyPass: boolean;
  /** Calendar day the bonus-box count below belongs to. */
  bonusBoxDay: string | null;
  /** Opt-in bonus classic boxes claimed on bonusBoxDay. Capped at 3. */
  bonusBoxesToday: number;
  /** Mini-set flavor counts. Missing on an old save; Classic is filled in on load. */
  variants: Record<string, Record<string, number>>;
  /** Collectible keys that have rolled the sparkle finish. Not part of the album. */
  glimmers: string[];
  /** Flavor a variant pal is showing on the couch and in the dex. */
  focus: Record<string, string>;
  /** Sparkle keys the player asked to view as the regular finish. */
  regularView: string[];
};

export type Presentation = {
  creatureId: string;
  tier: Tier;
  pose: Pose;
  mochiColorId?: string;
  /** Mini-set flavor, when this pal has one. Classic is included. */
  variantId?: string;
  isNewCreature: boolean;
  isNewPose: boolean;
  isNewColor: boolean;
  isNewVariant: boolean;
  /** This pull rolled the sparkle finish. */
  glimmer: boolean;
  isNewGlimmer: boolean;
  stardustGained: number;
  pityTriggered: boolean;
  usedFreeBox: boolean;
  headline: string;
};

export type PullOutcome = {
  state: GameState;
  presentation: Presentation;
};

export function initialState(): GameState {
  return {
    stardust: STARTING_STARDUST,
    pity: 0,
    mochiDry: 0,
    totalPulls: 0,
    lastFreeClaimAt: null,
    creatures: {},
    mochiColors: {},
    recent: [],
    fresh: [],
    soundOn: true,
    hapticsOn: true,
    musicOn: false,
    playerName: "",
    lastGiftDay: null,
    snuggleDay: null,
    snugglesToday: 0,
    goalsClaimed: [],
    backupTipSeen: false,
    selectedBox: "classic",
    streak: 0,
    goldenTickets: 0,
    bonds: {},
    accessories: {},
    shelf: [],
    room: "pastel",
    rooms: [],
    cosmetics: [],
    cozyPass: false,
    bonusBoxDay: null,
    bonusBoxesToday: 0,
    variants: {},
    glimmers: [],
    focus: {},
    regularView: [],
  };
}

/** What an uncollected pal shows in the album, so the real name stays a surprise. */
export const HIDDEN_PAL_NAME = "???";

export const NAME_LIMIT = 20;

/**
 * Cap a name while it is being typed, so the box never shows more letters
 * than it will keep. Counts whole characters, so an emoji is one letter.
 */
export function clampName(value: string): string {
  const letters = Array.from(value);
  return letters.length > NAME_LIMIT ? letters.slice(0, NAME_LIMIT).join("") : value;
}

/** Keep a short display name. Empty means the welcome screen should show. */
export function sanitizeName(value: unknown): string {
  if (typeof value !== "string") return "";
  const cleaned = value.replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
  return Array.from(cleaned).slice(0, NAME_LIMIT).join("");
}

export function palsTitle(name: string): string {
  return `${name}'s Pals`;
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/** Moves progress saved under an old creature id to the friend's current id. */
function withCurrentIds(value: Record<string, unknown>): Record<string, unknown> {
  const next = { ...value };
  for (const [oldId, newId] of Object.entries(RENAMED_CREATURES)) {
    if (!(oldId in next)) continue;
    if (!(newId in next)) next[newId] = next[oldId];
    delete next[oldId];
  }
  return next;
}

function sanitizeCreatures(value: unknown): Record<string, CreatureProgress> {
  if (!value || typeof value !== "object") return {};
  const saved = withCurrentIds(value as Record<string, unknown>);
  const next: Record<string, CreatureProgress> = {};
  for (const creature of CREATURES) {
    const entry = saved[creature.id];
    if (!entry || typeof entry !== "object") continue;
    const raw = entry as { poses?: unknown; pulls?: unknown };
    const poses = Array.isArray(raw.poses)
      ? raw.poses.filter((pose): pose is Pose => pose === 1 || pose === 2)
      : [];
    const unique = [...new Set(poses)].sort() as Pose[];
    if (unique.length === 0) continue;
    next[creature.id] = {
      poses: unique,
      pulls: Math.max(unique.length, Math.floor(asNumber(raw.pulls, unique.length))),
    };
  }
  return next;
}

/** Keeps only "Just met" entries the game can still draw, with renamed friends carried over. */
function sanitizeRecent(value: unknown): RecentPull[] {
  if (!Array.isArray(value)) return [];
  const next: RecentPull[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const raw = item as Partial<RecentPull>;
    const creature = typeof raw.creatureId === "string" ? creatureById(currentCreatureId(raw.creatureId)) : undefined;
    if (!creature || (raw.pose !== 1 && raw.pose !== 2)) continue;
    const color = typeof raw.mochiColorId === "string" ? mochiById(raw.mochiColorId) : undefined;
    next.push({
      creatureId: creature.id,
      pose: raw.pose,
      tier: creature.tier,
      mochiColorId: creature.id === MOCHI_ID ? color?.id : undefined,
      at: asNumber(raw.at, 0),
    });
    if (next.length === 12) break;
  }
  return next;
}

/** "New" dots are keyed by creature id, so renamed friends keep theirs. */
function sanitizeFresh(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .map((key) => {
      const [kind, id, ...rest] = key.split(":");
      return (kind === "c" || kind === "p") && id ? [kind, currentCreatureId(id), ...rest].join(":") : key;
    });
}

function sanitizeVariants(
  value: unknown,
  creatures: Record<string, CreatureProgress>,
  migrate: boolean,
): Record<string, Record<string, number>> {
  const saved = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const next: Record<string, Record<string, number>> = {};
  for (const [creatureId, flavors] of Object.entries(PAL_VARIANTS)) {
    const raw = saved[creatureId];
    const counts: Record<string, number> = {};
    if (raw && typeof raw === "object") {
      for (const flavor of flavors) {
        const count = Math.floor(asNumber((raw as Record<string, unknown>)[flavor.id], 0));
        if (count > 0) counts[flavor.id] = count;
      }
    }
    // A save from before flavors still met the pal, so Classic stays unlocked.
    if (migrate && creatures[creatureId] && Object.keys(counts).length === 0) counts[CLASSIC_VARIANT_ID] = 1;
    if (Object.keys(counts).length > 0) next[creatureId] = counts;
  }
  return next;
}

function sanitizeGlimmers(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const next: string[] = [];
  for (const item of value) {
    if (typeof item !== "string" || !isGlimmerKey(item) || next.includes(item)) continue;
    next.push(item);
  }
  return next;
}

function sanitizeFocus(value: unknown, variants: Record<string, Record<string, number>>): Record<string, string> {
  if (!value || typeof value !== "object") return {};
  const next: Record<string, string> = {};
  for (const [creatureId, raw] of Object.entries(value as Record<string, unknown>)) {
    if (typeof raw !== "string" || !variantById(creatureId, raw)) continue;
    if ((variants[creatureId]?.[raw] ?? 0) <= 0) continue;
    next[creatureId] = raw;
  }
  return next;
}

function sanitizeColors(value: unknown): Record<string, number> {
  if (!value || typeof value !== "object") return {};
  const next: Record<string, number> = {};
  for (const color of MOCHI_COLORS) {
    const count = asNumber((value as Record<string, unknown>)[color.id], 0);
    if (count > 0) next[color.id] = Math.floor(count);
  }
  return next;
}

function sanitizeDay(value: unknown): string | null {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

function sanitizeGoals(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return GOALS.filter((goal) => value.includes(goal.id)).map((goal) => goal.id);
}

function sanitizeBonds(value: unknown, owned: Record<string, CreatureProgress>): Record<string, number> {
  if (!value || typeof value !== "object") return {};
  const next: Record<string, number> = {};
  for (const creature of CREATURES) {
    if (!owned[creature.id]) continue;
    const hearts = Math.floor(asNumber((value as Record<string, unknown>)[creature.id], 0));
    if (hearts > 0) next[creature.id] = Math.min(BOND_MAX, hearts);
  }
  return next;
}

function sanitizeIdList(value: unknown, allowed: readonly string[]): string[] {
  if (!Array.isArray(value)) return [];
  const next: string[] = [];
  for (const item of value) {
    if (typeof item !== "string" || !allowed.includes(item) || next.includes(item)) continue;
    next.push(item);
  }
  return next;
}

function sanitizeAccessories(
  value: unknown,
  bonds: Record<string, number>,
  cosmetics: readonly string[],
): Record<string, string> {
  if (!value || typeof value !== "object") return {};
  const next: Record<string, string> = {};
  for (const creature of CREATURES) {
    const raw = (value as Record<string, unknown>)[creature.id];
    if (typeof raw !== "string" || !isWearable(raw)) continue;
    if (!canWearAccessory(raw, bonds[creature.id] ?? 0, cosmetics)) continue;
    next[creature.id] = raw;
  }
  return next;
}

function sanitizeShelf(value: unknown, owned: Record<string, CreatureProgress>, limit: number): string[] {
  if (!Array.isArray(value)) return [];
  const next: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") continue;
    const id = currentCreatureId(item);
    if (!owned[id] || next.includes(id)) continue;
    next.push(id);
    if (next.length === limit) break;
  }
  return next;
}

export function sanitizeState(raw: unknown): GameState {
  const base = initialState();
  if (!raw || typeof raw !== "object") return base;
  const saved = raw as Partial<GameState>;
  const snuggleDay = sanitizeDay(saved.snuggleDay);
  const creatures = sanitizeCreatures(saved.creatures);
  const lastGiftDay = sanitizeDay(saved.lastGiftDay);
  // A save from before streaks still collected a gift, so that day counts as day 1.
  let streak = Math.max(0, Math.min(9999, Math.floor(asNumber(saved.streak, 0))));
  if (saved.streak == null && lastGiftDay) streak = 1;
  const bonds = sanitizeBonds(saved.bonds, creatures);
  const cozyPass = saved.cozyPass === true;
  const cosmetics = sanitizeIdList(saved.cosmetics, SHOP_ACCESSORIES.map((item) => item.id));
  const rooms = sanitizeIdList(saved.rooms, ROOM_THEMES.filter((room) => room.cost > 0).map((room) => room.id));
  const room = typeof saved.room === "string" && isRoomId(saved.room) && (saved.room === "pastel" || rooms.includes(saved.room))
    ? saved.room
    : "pastel";
  const bonusBoxDay = sanitizeDay(saved.bonusBoxDay);
  const variants = sanitizeVariants(saved.variants, creatures, saved.variants == null);
  const glimmers = sanitizeGlimmers(saved.glimmers);
  return {
    stardust: Math.max(0, Math.floor(asNumber(saved.stardust, base.stardust))),
    pity: Math.max(0, Math.min(PITY_THRESHOLD, Math.floor(asNumber(saved.pity, 0)))),
    mochiDry: Math.max(0, Math.min(MOCHI_COLOR_PITY, Math.floor(asNumber(saved.mochiDry, 0)))),
    totalPulls: Math.max(0, Math.floor(asNumber(saved.totalPulls, 0))),
    lastFreeClaimAt: typeof saved.lastFreeClaimAt === "number" ? saved.lastFreeClaimAt : null,
    creatures,
    mochiColors: sanitizeColors(saved.mochiColors),
    recent: sanitizeRecent(saved.recent),
    fresh: sanitizeFresh(saved.fresh),
    soundOn: saved.soundOn !== false,
    hapticsOn: saved.hapticsOn !== false,
    musicOn: saved.musicOn === true,
    playerName: sanitizeName(saved.playerName),
    lastGiftDay,
    snuggleDay,
    snugglesToday: snuggleDay
      ? Math.max(0, Math.min(SNUGGLES_PER_DAY, Math.floor(asNumber(saved.snugglesToday, 0))))
      : 0,
    goalsClaimed: sanitizeGoals(saved.goalsClaimed),
    backupTipSeen: saved.backupTipSeen === true,
    selectedBox: typeof saved.selectedBox === "string" && isBoxId(saved.selectedBox) ? saved.selectedBox : "classic",
    streak,
    goldenTickets: Math.max(0, Math.min(99, Math.floor(asNumber(saved.goldenTickets, 0)))),
    bonds,
    accessories: sanitizeAccessories(saved.accessories, bonds, cosmetics),
    shelf: sanitizeShelf(saved.shelf, creatures, shelfLimit(cozyPass)),
    room,
    rooms,
    cosmetics,
    cozyPass,
    bonusBoxDay,
    bonusBoxesToday: bonusBoxDay
      ? Math.max(0, Math.min(BONUS_BOX_CAP, Math.floor(asNumber(saved.bonusBoxesToday, 0))))
      : 0,
    variants,
    glimmers,
    focus: sanitizeFocus(saved.focus, variants),
    regularView: sanitizeGlimmers(saved.regularView).filter((key) => glimmers.includes(key)),
  };
}

export function freeBoxReady(state: GameState, now: number): boolean {
  return msUntilFreeBox(state, now) === 0;
}

/** Cozy Pass shortens the free classic box from 4 hours to 2. */
export function cooldownMs(state: GameState): number {
  return state.cozyPass ? FREE_BOX_COOLDOWN_MS / 2 : FREE_BOX_COOLDOWN_MS;
}

/** Never longer than one cooldown, even if the device clock was set back. */
export function msUntilFreeBox(state: GameState, now: number): number {
  if (state.lastFreeClaimAt == null) return 0;
  const cap = cooldownMs(state);
  return Math.max(0, Math.min(cap, cap - (now - state.lastFreeClaimAt)));
}

export function bonusBoxesLeft(state: GameState, now: number): number {
  const used = state.bonusBoxDay === dayKey(now) ? state.bonusBoxesToday : 0;
  return Math.max(0, BONUS_BOX_CAP - used);
}

/** The calendar day on this device, as YYYY-MM-DD. The daily gift and snuggles reset with it. */
export function dayKey(now: number): string {
  const date = new Date(now);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/**
 * A device clock that was set forward and then back would leave the free box,
 * the gift and the snuggles waiting on a day that is far away. Pull any
 * time stamp from the future back to now, so the longest wait is the normal one.
 */
export function healClock(state: GameState, now: number): GameState {
  const today = dayKey(now);
  const lateFree = state.lastFreeClaimAt != null && state.lastFreeClaimAt > now;
  const lateGift = state.lastGiftDay != null && state.lastGiftDay > today;
  const lateSnuggle = state.snuggleDay != null && state.snuggleDay > today;
  if (!lateFree && !lateGift && !lateSnuggle) return state;
  return {
    ...state,
    lastFreeClaimAt: lateFree ? now : state.lastFreeClaimAt,
    lastGiftDay: lateGift ? today : state.lastGiftDay,
    snuggleDay: lateSnuggle ? today : state.snuggleDay,
  };
}

export function giftReady(state: GameState, now: number): boolean {
  return state.lastGiftDay !== dayKey(now);
}

/** The calendar day before `day` (YYYY-MM-DD), on the device's own calendar. */
export function previousDayKey(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  const cursor = new Date(year, month - 1, date);
  cursor.setDate(cursor.getDate() - 1);
  return dayKey(cursor.getTime());
}

export const STREAK_CYCLE = 7;

export type StreakReward = { day: number; stardust: number; golden: boolean };

/**
 * Days 1–6 pay a little more stardust each day. Day 1 matches the original
 * daily gift. Day 7 hands over a free Golden Box (and a small sprinkle).
 * The list repeats, so day 8 is day 1 of the next week.
 */
export const STREAK_REWARDS: StreakReward[] = [
  { day: 1, stardust: DAILY_GIFT, golden: false },
  { day: 2, stardust: 24, golden: false },
  { day: 3, stardust: 28, golden: false },
  { day: 4, stardust: 32, golden: false },
  { day: 5, stardust: 38, golden: false },
  { day: 6, stardust: 44, golden: false },
  { day: 7, stardust: 16, golden: true },
];

export type StreakView = {
  /** Today's check-in is already collected. */
  claimedToday: boolean;
  /** The day (1–7) that is filled today, or ready to collect. */
  focusDay: number;
  /** How many of the 7 dots are filled. */
  filled: number;
  /** True when yesterday was collected, so today continues the chain. */
  continued: boolean;
};

/** What the 7-day tracker should draw right now. */
export function streakView(state: GameState, now: number): StreakView {
  const today = dayKey(now);
  const continued = state.lastGiftDay != null && state.streak > 0 && state.lastGiftDay === previousDayKey(today);
  if (state.lastGiftDay === today && state.streak > 0) {
    const focusDay = ((state.streak - 1) % STREAK_CYCLE) + 1;
    return { claimedToday: true, focusDay, filled: focusDay, continued: true };
  }
  if (continued) {
    const focusDay = (state.streak % STREAK_CYCLE) + 1;
    return { claimedToday: false, focusDay, filled: focusDay - 1, continued: true };
  }
  return { claimedToday: false, focusDay: 1, filled: 0, continued: false };
}

/** Once a calendar day. A missed day starts the 7-day tracker over at day 1. */
export function claimGift(state: GameState, now: number): GameState | null {
  if (!giftReady(state, now)) return null;
  const today = dayKey(now);
  const continued = state.lastGiftDay != null && state.streak > 0 && state.lastGiftDay === previousDayKey(today);
  const streak = continued ? state.streak + 1 : 1;
  const reward = STREAK_REWARDS[((streak - 1) % STREAK_CYCLE)];
  return {
    ...state,
    stardust: state.stardust + reward.stardust,
    lastGiftDay: today,
    streak,
    goldenTickets: state.goldenTickets + (reward.golden ? 1 : 0),
  };
}

/** Snuggles that still pay stardust today. */
export function snugglesLeft(state: GameState, now: number): number {
  return state.snuggleDay === dayKey(now) ? Math.max(0, SNUGGLES_PER_DAY - state.snugglesToday) : SNUGGLES_PER_DAY;
}

/**
 * Snuggle a friend the player has met. The first few each day pay a little
 * stardust; after that a snuggle is still a snuggle, it just pays nothing.
 */
export function snuggle(state: GameState, creatureId: string, now: number): { state: GameState; gained: number } {
  if ((state.creatures[creatureId]?.poses.length ?? 0) === 0) return { state, gained: 0 };
  const paying = snugglesLeft(state, now) > 0;
  const bond = state.bonds[creatureId] ?? 0;
  const nextBond = Math.min(BOND_MAX, bond + 1);
  // The day's paid snuggles can run out. A snuggle still fills a heart until the meter is full.
  if (!paying && nextBond === bond) return { state, gained: 0 };
  const today = dayKey(now);
  const used = state.snuggleDay === today ? state.snugglesToday : 0;
  return {
    state: {
      ...state,
      stardust: state.stardust + (paying ? SNUGGLE_DUST : 0),
      snuggleDay: paying ? today : state.snuggleDay,
      snugglesToday: paying ? used + 1 : state.snugglesToday,
      bonds: nextBond === bond ? state.bonds : { ...state.bonds, [creatureId]: nextBond },
    },
    gained: paying ? SNUGGLE_DUST : 0,
  };
}

export function selectBox(state: GameState, id: string): GameState {
  if (!isBoxId(id) || state.selectedBox === id) return state;
  return { ...state, selectedBox: id };
}

/** Adds a met pal to the shelf, or takes them off. A full shelf stays full. */
export function toggleShelf(state: GameState, creatureId: string): GameState {
  if ((state.creatures[creatureId]?.poses.length ?? 0) === 0) return state;
  if (state.shelf.includes(creatureId)) {
    return { ...state, shelf: state.shelf.filter((id) => id !== creatureId) };
  }
  if (state.shelf.length >= shelfLimit(state.cozyPass)) return state;
  return { ...state, shelf: [...state.shelf, creatureId] };
}

/** Puts an unlocked accessory on a pal, or takes it off when id is null. */
export function equipAccessory(state: GameState, creatureId: string, accessoryId: string | null): GameState {
  if ((state.creatures[creatureId]?.poses.length ?? 0) === 0) return state;
  const accessories = { ...state.accessories };
  if (accessoryId == null) {
    if (!accessories[creatureId]) return state;
    delete accessories[creatureId];
    return { ...state, accessories };
  }
  if (!canWearAccessory(accessoryId, state.bonds[creatureId] ?? 0, state.cosmetics)) return state;
  if (accessories[creatureId] === accessoryId) return state;
  accessories[creatureId] = accessoryId;
  return { ...state, accessories };
}

export function buyCosmetic(state: GameState, id: string): GameState | null {
  const item = SHOP_ACCESSORIES.find((entry) => entry.id === id);
  if (!item || state.cosmetics.includes(item.id) || state.stardust < item.cost) return null;
  return { ...state, stardust: state.stardust - item.cost, cosmetics: [...state.cosmetics, item.id] };
}

export function buyRoom(state: GameState, id: string): GameState | null {
  const room = ROOM_THEMES.find((entry) => entry.id === id);
  if (!room || room.cost === 0 || state.rooms.includes(room.id) || state.stardust < room.cost) return null;
  return { ...state, stardust: state.stardust - room.cost, rooms: [...state.rooms, room.id] };
}

export function selectRoom(state: GameState, id: string): GameState {
  if (!isRoomId(id)) return state;
  if (id !== "pastel" && !state.rooms.includes(id)) return state;
  if (state.room === id) return state;
  return { ...state, room: id };
}

/** Demo switch for the Cozy Supporter Pass. Turning it off tucks a sixth pal away. */
export function setCozyPass(state: GameState, on: boolean): GameState {
  if (state.cozyPass === on) return state;
  const next = { ...state, cozyPass: on };
  if (!on && next.shelf.length > shelfLimit(false)) {
    next.shelf = next.shelf.slice(0, shelfLimit(false));
  }
  return next;
}

/**
 * Spend stardust to meet a pal who is still missing. Look 1 is unlocked.
 * Mochi Bun also comes with the classic Vanilla bake.
 */
export function craftPal(state: GameState, creatureId: string, now: number): PullOutcome | null {
  const creature = creatureById(creatureId);
  if (!creature) return null;
  if ((state.creatures[creature.id]?.poses.length ?? 0) > 0) return null;
  const cost = CRAFT_COST[creature.tier];
  if (state.stardust < cost) return null;
  const mochi = creature.id === MOCHI_ID;
  const hadColor = mochi && (state.mochiColors[CLASSIC_MOCHI_ID] ?? 0) > 0;
  const classic = classicFlavor(creature.id);
  const fresh = [...state.fresh, `c:${creature.id}`, `p:${creature.id}:1`];
  if (mochi && !hadColor) fresh.push(`m:${CLASSIC_MOCHI_ID}`);
  if (classic) fresh.push(`f:${creature.id}:${classic.id}`);
  const next: GameState = {
    ...state,
    stardust: state.stardust - cost,
    creatures: { ...state.creatures, [creature.id]: { poses: [1], pulls: 1 } },
    mochiColors: mochi
      ? { ...state.mochiColors, [CLASSIC_MOCHI_ID]: (state.mochiColors[CLASSIC_MOCHI_ID] ?? 0) + 1 }
      : state.mochiColors,
    variants: classic
      ? { ...state.variants, [creature.id]: { ...state.variants[creature.id], [classic.id]: 1 } }
      : state.variants,
    fresh,
    recent: [
      { creatureId: creature.id, pose: 1 as Pose, tier: creature.tier, mochiColorId: mochi ? CLASSIC_MOCHI_ID : undefined, at: now },
      ...state.recent,
    ].slice(0, 12),
  };
  return {
    state: next,
    presentation: {
      creatureId: creature.id,
      tier: creature.tier,
      pose: 1,
      mochiColorId: mochi ? CLASSIC_MOCHI_ID : undefined,
      variantId: classic?.id,
      isNewCreature: true,
      isNewPose: true,
      isNewColor: mochi && !hadColor,
      isNewVariant: Boolean(classic),
      glimmer: false,
      isNewGlimmer: false,
      stardustGained: 0,
      pityTriggered: false,
      usedFreeBox: false,
      headline: "Crafted with care",
    },
  };
}

export type OpenTerms = {
  box: BoxDef;
  freeClassic: boolean;
  ticket: boolean;
  cost: number;
  ok: boolean;
};

/** Whether the box on the desk can be opened, and whether it is free. */
export function openTerms(state: GameState, now: number): OpenTerms {
  const box = boxById(state.selectedBox);
  const freeClassic = box.freeEveryCooldown && freeBoxReady(state, now);
  const ticket = box.takesGoldenTicket && state.goldenTickets > 0;
  return {
    box,
    freeClassic,
    ticket,
    cost: box.cost,
    ok: freeClassic || ticket || state.stardust >= box.cost,
  };
}

export function canOpenBox(state: GameState, now: number): boolean {
  return openTerms(state, now).ok;
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}

export type AlbumStats = {
  discovered: number;
  creatureTotal: number;
  poses: number;
  poseTotal: number;
  colors: number;
  colorTotal: number;
  album: number;
  albumTotal: number;
  percent: number;
  /** Sparkle finishes found. Kept off the album percent. */
  glimmers: number;
};

export function albumStats(state: GameState): AlbumStats {
  const discovered = CREATURES.filter((creature) => (state.creatures[creature.id]?.poses.length ?? 0) > 0).length;
  const poses = CREATURES.reduce((sum, creature) => sum + (state.creatures[creature.id]?.poses.length ?? 0), 0);
  const colors = MOCHI_COLORS.filter((color) => (state.mochiColors[color.id] ?? 0) > 0).length;
  const poseTotal = CREATURES.length * 2;
  const colorTotal = MOCHI_COLORS.length;
  const album = ownedCollectibles(state);
  const albumTotal = ALBUM_TOTAL;
  return {
    discovered,
    creatureTotal: CREATURES.length,
    poses,
    poseTotal,
    colors,
    colorTotal,
    album,
    albumTotal,
    percent: albumTotal === 0 ? 0 : album / albumTotal,
    glimmers: state.glimmers.length,
  };
}

export type GoalMeasure = "friends" | "boxes" | "colors" | "epic" | "legendary" | "looks" | "album";

export type Goal = {
  id: string;
  title: string;
  measure: GoalMeasure;
  /** For "album" this is a percentage. */
  target: number;
  reward: number;
};

/**
 * One-time goals. Each pays its reward once, when the player collects it.
 * The album goals also get a little celebration the moment they are reached.
 * Never reuse an id for a different goal; saves remember collected ids.
 */
export const GOALS: Goal[] = [
  { id: "friends-5", title: "Meet 5 friends", measure: "friends", target: 5, reward: 50 },
  { id: "friends-10", title: "Meet 10 friends", measure: "friends", target: 10, reward: 75 },
  { id: "friends-20", title: "Meet 20 friends", measure: "friends", target: 20, reward: 125 },
  { id: "friends-all", title: "Meet every friend", measure: "friends", target: CREATURES.length, reward: 250 },
  { id: "boxes-10", title: "Open 10 boxes", measure: "boxes", target: 10, reward: 50 },
  { id: "boxes-50", title: "Open 50 boxes", measure: "boxes", target: 50, reward: 100 },
  { id: "boxes-100", title: "Open 100 boxes", measure: "boxes", target: 100, reward: 150 },
  { id: "epic-1", title: "Meet an Epic friend", measure: "epic", target: 1, reward: 50 },
  { id: "legendary-1", title: "Meet a Legendary friend", measure: "legendary", target: 1, reward: 100 },
  { id: "looks-5", title: "Find both looks of 5 friends", measure: "looks", target: 5, reward: 75 },
  { id: "colors-5", title: "Bake 5 Mochi colors", measure: "colors", target: 5, reward: 50 },
  { id: "colors-10", title: "Bake 10 Mochi colors", measure: "colors", target: 10, reward: 100 },
  { id: "colors-all", title: "Bake every Mochi color", measure: "colors", target: MOCHI_COLORS.length, reward: 250 },
  { id: "album-25", title: "Fill a quarter of the album", measure: "album", target: 25, reward: 75 },
  { id: "album-50", title: "Fill half of the album", measure: "album", target: 50, reward: 150 },
  { id: "album-75", title: "Fill three quarters of the album", measure: "album", target: 75, reward: 225 },
  { id: "album-100", title: "Finish the album", measure: "album", target: 100, reward: 500 },
];

export function goalById(id: string): Goal | undefined {
  return GOALS.find((goal) => goal.id === id);
}

function metInTier(state: GameState, tier: Tier): number {
  return creaturesInTier(tier).filter((creature) => (state.creatures[creature.id]?.poses.length ?? 0) > 0).length;
}

/** How far along a goal is, in the same unit as its target. Never more than the target. */
export function goalProgress(goal: Goal, state: GameState): number {
  const stats = albumStats(state);
  let value = 0;
  if (goal.measure === "friends") value = stats.discovered;
  else if (goal.measure === "boxes") value = state.totalPulls;
  else if (goal.measure === "colors") value = stats.colors;
  else if (goal.measure === "epic") value = metInTier(state, "epic");
  else if (goal.measure === "legendary") value = metInTier(state, "legendary");
  else if (goal.measure === "looks") {
    value = CREATURES.filter((creature) => (state.creatures[creature.id]?.poses.length ?? 0) >= 2).length;
  } else {
    // Whole percent, rounded down, so "a quarter" is never paid a sticker early.
    value = stats.albumTotal === 0 ? 0 : Math.floor((stats.album * 100) / stats.albumTotal);
  }
  return Math.min(goal.target, value);
}

export function goalReached(goal: Goal, state: GameState): boolean {
  return goalProgress(goal, state) >= goal.target;
}

/** Goals that are reached and still waiting to be collected. */
export function goalsReady(state: GameState): Goal[] {
  return GOALS.filter((goal) => !state.goalsClaimed.includes(goal.id) && goalReached(goal, state));
}

/** Pays a reached goal once. Returns null when there is nothing to collect. */
export function claimGoal(state: GameState, goalId: string): GameState | null {
  const goal = goalById(goalId);
  if (!goal || state.goalsClaimed.includes(goal.id) || !goalReached(goal, state)) return null;
  return { ...state, stardust: state.stardust + goal.reward, goalsClaimed: [...state.goalsClaimed, goal.id] };
}

/** The biggest album goal a pull just reached, if any. It gets a celebration. */
export function albumGoalCrossed(before: GameState, after: GameState): Goal | null {
  const crossed = GOALS.filter(
    (goal) => goal.measure === "album" && !goalReached(goal, before) && goalReached(goal, after),
  );
  return crossed.length > 0 ? crossed[crossed.length - 1] : null;
}

function tierFromRoll(roll: number, rates: BoxRate[]): Tier {
  let cursor = 0;
  for (const rate of rates) {
    cursor += rate.chance;
    if (roll < cursor) return rate.tier;
  }
  return rates[rates.length - 1]?.tier ?? "legendary";
}

function creaturesForBox(box: BoxDef, tier: Tier) {
  const allow = box.pool ? new Set<string>(box.pool) : null;
  const match = (wanted: Tier) =>
    CREATURES.filter((creature) => creature.tier === wanted && (!allow || allow.has(creature.id)));
  const exact = match(tier);
  if (exact.length > 0) return exact;
  const order: Tier[] = ["legendary", "epic", "rare", "common"];
  const start = Math.max(0, order.indexOf(tier));
  for (const wanted of order.slice(start).concat(order.slice(0, start))) {
    const pool = match(wanted);
    if (pool.length > 0) return pool;
  }
  return CREATURES;
}

function colorWeight(color: MochiColor): number {
  return color.rare ? MOCHI_RARE_WEIGHT : MOCHI_COMMON_WEIGHT;
}

/** Chance that a single Mochi Bun rolls one particular rare color (Rainbow, Midnight, or Sakura). */
export function rareColorShare(): number {
  const total = MOCHI_COLORS.reduce((sum, color) => sum + colorWeight(color), 0);
  return total === 0 ? 0 : MOCHI_RARE_WEIGHT / total;
}

function pickColor(roll: number, pool: MochiColor[]): MochiColor {
  const total = pool.reduce((sum, color) => sum + colorWeight(color), 0);
  let cursor = roll * total;
  for (const color of pool) {
    cursor -= colorWeight(color);
    if (cursor < 0) return color;
  }
  return pool[pool.length - 1];
}

/**
 * Rolls a Mochi color. Rare colors stay rare, but after a run of repeats the
 * oven promises a color the player doesn't have yet.
 */
function rollMochiColor(state: GameState, roll: number): MochiColor {
  const missing = MOCHI_COLORS.filter((color) => (state.mochiColors[color.id] ?? 0) === 0);
  const promised = missing.length > 0 && state.mochiDry + 1 >= MOCHI_COLOR_PITY;
  return pickColor(roll, promised ? missing : MOCHI_COLORS);
}

function headlineFor(input: {
  isNewCreature: boolean;
  isNewPose: boolean;
  isNewColor: boolean;
  isNewVariant: boolean;
  isNewGlimmer: boolean;
  mochi: boolean;
  pityTriggered: boolean;
}): string {
  if (input.pityTriggered && input.isNewCreature) return "The box kept its promise";
  if (input.isNewCreature) return "New friend!";
  if (input.mochi && input.isNewColor) return "New color!";
  if (input.isNewVariant) return "New flavor!";
  if (input.isNewGlimmer) return `${SPECIAL_VARIANT_NAME}!`;
  if (input.isNewPose) return "New look!";
  if (input.pityTriggered) return "Pity sparkle";
  return "Already snuggled";
}

export function performPull(
  state: GameState,
  rng: () => number,
  now: number,
  options?: { bonus?: boolean },
): PullOutcome | null {
  const bonus = options?.bonus === true;
  if (bonus && bonusBoxesLeft(state, now) <= 0) return null;
  const box = bonus ? boxById("classic") : boxById(state.selectedBox);
  const usedFreeBox = !bonus && box.freeEveryCooldown && freeBoxReady(state, now);
  const usedTicket = !bonus && !usedFreeBox && box.takesGoldenTicket && state.goldenTickets > 0;
  if (!bonus && !usedFreeBox && !usedTicket && state.stardust < box.cost) return null;

  let tier = tierFromRoll(rng(), box.rates);
  let pityTriggered = false;
  if (state.pity + 1 >= PITY_THRESHOLD && (tier === "common" || tier === "rare")) {
    pityTriggered = true;
    tier = rng() < PITY_LEGENDARY_CHANCE ? "legendary" : "epic";
  }

  const source = creaturesForBox(box, tier);
  const creature = source[Math.min(source.length - 1, Math.floor(rng() * source.length))];
  // The card shows the pal's real rarity, which is the rolled tier whenever that shelf has pals.
  tier = creature.tier;
  const flavor = PAL_VARIANTS[creature.id] ? rollFlavor(creature.id, rng()) : undefined;
  const pose: Pose = !flavor || flavor.classic ? (rng() < 0.5 ? 1 : 2) : 1;
  const mochiColor = creature.id === MOCHI_ID ? rollMochiColor(state, rng()) : undefined;
  const glimmer = rollGlimmer(rng());

  const previous = state.creatures[creature.id];
  const hadCreature = (previous?.poses.length ?? 0) > 0;
  const hadPose = previous?.poses.includes(pose) ?? false;
  const hadColor = mochiColor ? (state.mochiColors[mochiColor.id] ?? 0) > 0 : false;
  const hadVariant = flavor ? (state.variants[creature.id]?.[flavor.id] ?? 0) > 0 : false;

  let stardustGained = SPARKLE_DUST;
  if (!hadCreature) stardustGained += NEW_FRIEND_BONUS;
  if (mochiColor) {
    if (hadColor) stardustGained += mochiColor.rare ? DUPE_STARDUST.rare : DUPE_STARDUST.common;
  } else if (flavor && !flavor.classic) {
    if (hadVariant) stardustGained += DUPE_STARDUST[tier];
  } else if (flavor?.classic) {
    if (hadVariant && hadPose) stardustGained += DUPE_STARDUST[tier];
  } else if (hadPose) {
    stardustGained += DUPE_STARDUST[tier];
  }

  const cost = bonus || usedFreeBox || usedTicket ? 0 : box.cost;
  const today = dayKey(now);
  const bonusUsed = state.bonusBoxDay === today ? state.bonusBoxesToday : 0;
  const poses = [...new Set([...(previous?.poses ?? []), pose])].sort() as Pose[];
  const fresh = [...state.fresh];
  if (!hadCreature) fresh.push(`c:${creature.id}`);
  if (!hadPose) fresh.push(`p:${creature.id}:${pose}`);
  if (mochiColor && !hadColor) fresh.push(`m:${mochiColor.id}`);
  if (flavor && !hadVariant) fresh.push(`f:${creature.id}:${flavor.id}`);
  const glimmerKey = glimmerKeyFor(creature.id, flavor?.id, mochiColor?.id);
  const hadGlimmer = state.glimmers.includes(glimmerKey);
  const glimmers = glimmer && !hadGlimmer ? [...state.glimmers, glimmerKey] : state.glimmers;
  const variants = flavor
    ? {
        ...state.variants,
        [creature.id]: {
          ...state.variants[creature.id],
          [flavor.id]: (state.variants[creature.id]?.[flavor.id] ?? 0) + 1,
        },
      }
    : state.variants;

  const next: GameState = {
    ...state,
    stardust: state.stardust - cost + stardustGained,
    pity: tier === "epic" || tier === "legendary" ? 0 : state.pity + 1,
    mochiDry: mochiColor ? (hadColor ? Math.min(MOCHI_COLOR_PITY, state.mochiDry + 1) : 0) : state.mochiDry,
    totalPulls: state.totalPulls + 1,
    lastFreeClaimAt: usedFreeBox ? now : state.lastFreeClaimAt,
    goldenTickets: usedTicket ? state.goldenTickets - 1 : state.goldenTickets,
    bonusBoxDay: bonus ? today : state.bonusBoxDay,
    bonusBoxesToday: bonus ? bonusUsed + 1 : state.bonusBoxesToday,
    creatures: {
      ...state.creatures,
      [creature.id]: { poses, pulls: (previous?.pulls ?? 0) + 1 },
    },
    mochiColors: mochiColor
      ? { ...state.mochiColors, [mochiColor.id]: (state.mochiColors[mochiColor.id] ?? 0) + 1 }
      : state.mochiColors,
    variants,
    glimmers,
    focus: flavor && !state.focus[creature.id] ? { ...state.focus, [creature.id]: flavor.id } : state.focus,
    recent: [
      { creatureId: creature.id, pose, tier, mochiColorId: mochiColor?.id, at: now },
      ...state.recent,
    ].slice(0, 12),
    fresh,
  };

  return {
    state: next,
    presentation: {
      creatureId: creature.id,
      tier,
      pose,
      mochiColorId: mochiColor?.id,
      variantId: flavor?.id,
      isNewCreature: !hadCreature,
      isNewPose: !hadPose,
      isNewColor: mochiColor ? !hadColor : false,
      isNewVariant: Boolean(flavor) && !hadVariant,
      glimmer,
      isNewGlimmer: glimmer && !hadGlimmer,
      stardustGained,
      pityTriggered,
      usedFreeBox,
      headline: headlineFor({
        isNewCreature: !hadCreature,
        isNewPose: !hadPose,
        isNewColor: mochiColor ? !hadColor : false,
        isNewVariant: Boolean(flavor) && !hadVariant,
        isNewGlimmer: glimmer && !hadGlimmer,
        mochi: Boolean(mochiColor),
        pityTriggered,
      }),
    },
  };
}

/**
 * Spend stardust on a missing flavor of a pal the player has already met.
 * Mochi colors use the common price. A pal who has not been met yet is
 * crafted with craftPal instead.
 */
export function craftVariant(state: GameState, creatureId: string, variantId: string, now: number): PullOutcome | null {
  const creature = creatureById(creatureId);
  if (!creature || (state.creatures[creature.id]?.poses.length ?? 0) === 0) return null;
  if (creature.id === MOCHI_ID) {
    const color = mochiById(variantId);
    if (!color || (state.mochiColors[color.id] ?? 0) > 0) return null;
    const cost = variantCraftCost("common");
    if (state.stardust < cost) return null;
    return {
      state: {
        ...state,
        stardust: state.stardust - cost,
        mochiColors: { ...state.mochiColors, [color.id]: 1 },
        fresh: [...state.fresh, `m:${color.id}`],
      },
      presentation: {
        creatureId: creature.id,
        tier: creature.tier,
        pose: 1,
        mochiColorId: color.id,
        isNewCreature: false,
        isNewPose: false,
        isNewColor: true,
        isNewVariant: false,
        glimmer: false,
        isNewGlimmer: false,
        stardustGained: 0,
        pityTriggered: false,
        usedFreeBox: false,
        headline: "Crafted with care",
      },
    };
  }
  const flavor = variantById(creature.id, variantId);
  if (!flavor || (state.variants[creature.id]?.[flavor.id] ?? 0) > 0) return null;
  const cost = variantCraftCost(creature.tier);
  if (state.stardust < cost) return null;
  return {
    state: {
      ...state,
      stardust: state.stardust - cost,
      variants: {
        ...state.variants,
        [creature.id]: { ...state.variants[creature.id], [flavor.id]: 1 },
      },
      focus: state.focus[creature.id] ? state.focus : { ...state.focus, [creature.id]: flavor.id },
      fresh: [...state.fresh, `f:${creature.id}:${flavor.id}`],
    },
    presentation: {
      creatureId: creature.id,
      tier: creature.tier,
      pose: 1,
      variantId: flavor.id,
      isNewCreature: false,
      isNewPose: false,
      isNewColor: false,
      isNewVariant: true,
      glimmer: false,
      isNewGlimmer: false,
      stardustGained: 0,
      pityTriggered: false,
      usedFreeBox: false,
      headline: "Crafted with care",
    },
  };
}

export function focusVariant(state: GameState, creatureId: string, variantId: string): GameState {
  if ((state.variants[creatureId]?.[variantId] ?? 0) <= 0) return state;
  if (state.focus[creatureId] === variantId) return state;
  return { ...state, focus: { ...state.focus, [creatureId]: variantId } };
}

/** Show the regular finish, or go back to the sparkle finish, for one collectible. */
export function setRegularView(state: GameState, key: string, regular: boolean): GameState {
  if (!isGlimmerKey(key) || !state.glimmers.includes(key)) return state;
  const listed = state.regularView.includes(key);
  if (regular === listed) return state;
  return {
    ...state,
    regularView: regular ? [...state.regularView, key] : state.regularView.filter((item) => item !== key),
  };
}

export function glimmerVisible(state: GameState, key: string): boolean {
  return state.glimmers.includes(key) && !state.regularView.includes(key);
}

function mulberry32(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(value ^ (value >>> 15), 1 | value);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Days a consistent player needs to finish the 62-collectible album.
 * Each day they claim the streak, open two free Classic boxes, open the
 * three opt-in bonus boxes, spend a golden ticket when they have one, snuggle,
 * claim goals, and craft the cheapest missing pal or flavor they can afford.
 */
export function daysToFinishAlbum(seed: number): number {
  const rng = mulberry32(seed);
  let state = initialState();
  const origin = new Date(2026, 0, 5, 9, 0, 0, 0).getTime();
  for (let day = 1; day <= 80; day += 1) {
    const morning = origin + (day - 1) * 24 * 60 * 60 * 1000;
    const gift = claimGift(state, morning);
    if (gift) state = gift;
    // Morning and evening. The 4-hour timer allows a third open, and a steady
    // player still lands on about two or three free Classic boxes a day.
    for (let box = 0; box < 2; box += 1) {
      const at = morning + box * FREE_BOX_COOLDOWN_MS * 2;
      const pull = performPull({ ...state, selectedBox: "classic" }, rng, at);
      if (pull) state = pull.state;
    }
    for (let bonus = 0; bonus < BONUS_BOX_CAP; bonus += 1) {
      const pull = performPull(state, rng, morning, { bonus: true });
      if (pull) state = pull.state;
    }
    if (state.goldenTickets > 0) {
      const pull = performPull({ ...state, selectedBox: "golden" }, rng, morning);
      if (pull) state = { ...pull.state, selectedBox: "classic" };
    }
    const friend = CREATURES.find((creature) => (state.creatures[creature.id]?.poses.length ?? 0) > 0);
    if (friend) {
      for (let hug = 0; hug < SNUGGLES_PER_DAY; hug += 1) {
        state = snuggle(state, friend.id, morning).state;
      }
    }
    for (const goal of goalsReady(state)) {
      const paid = claimGoal(state, goal.id);
      if (paid) state = paid;
    }
    for (let guard = 0; guard < 80; guard += 1) {
      const craft = cheapestCraft(state);
      if (!craft) break;
      const outcome = craft.kind === "pal" ? craftPal(state, craft.id, morning) : craftVariant(state, craft.id, craft.variantId, morning);
      if (!outcome) break;
      state = outcome.state;
    }
    if (ownedCollectibles(state) >= ALBUM_TOTAL) return day;
  }
  return 81;
}

function cheapestCraft(state: GameState): { kind: "pal"; id: string } | { kind: "flavor"; id: string; variantId: string } | null {
  let bestCost = Number.POSITIVE_INFINITY;
  let best: { kind: "pal"; id: string } | { kind: "flavor"; id: string; variantId: string } | null = null;
  const consider = (cost: number, next: { kind: "pal"; id: string } | { kind: "flavor"; id: string; variantId: string }) => {
    if (state.stardust < cost || cost >= bestCost) return;
    bestCost = cost;
    best = next;
  };
  for (const creature of CREATURES) {
    if ((state.creatures[creature.id]?.poses.length ?? 0) === 0) {
      consider(CRAFT_COST[creature.tier], { kind: "pal", id: creature.id });
      continue;
    }
    if (creature.id === MOCHI_ID) {
      for (const color of MOCHI_COLORS) {
        if ((state.mochiColors[color.id] ?? 0) > 0) continue;
        consider(variantCraftCost("common"), { kind: "flavor", id: creature.id, variantId: color.id });
      }
      continue;
    }
    for (const flavor of PAL_VARIANTS[creature.id] ?? []) {
      if ((state.variants[creature.id]?.[flavor.id] ?? 0) > 0) continue;
      consider(variantCraftCost(creature.tier), { kind: "flavor", id: creature.id, variantId: flavor.id });
    }
  }
  return best;
}

export function forgetFresh(state: GameState, keys: string[]): GameState {
  if (keys.length === 0) return state;
  const drop = new Set(keys);
  return { ...state, fresh: state.fresh.filter((key) => !drop.has(key)) };
}

export function colorIsRare(id: string | undefined): boolean {
  return id ? (mochiById(id)?.rare ?? false) : false;
}
