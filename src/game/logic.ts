import {
  BOX_COST,
  DAILY_GIFT,
  DUPE_STARDUST,
  FREE_BOX_COOLDOWN_MS,
  MOCHI_COLOR_PITY,
  MOCHI_COMMON_WEIGHT,
  MOCHI_RARE_WEIGHT,
  NEW_FRIEND_BONUS,
  PITY_LEGENDARY_CHANCE,
  PITY_THRESHOLD,
  RATES,
  SNUGGLES_PER_DAY,
  SNUGGLE_DUST,
  SPARKLE_DUST,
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
};

export type Presentation = {
  creatureId: string;
  tier: Tier;
  pose: Pose;
  mochiColorId?: string;
  isNewCreature: boolean;
  isNewPose: boolean;
  isNewColor: boolean;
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
  };
}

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

export function sanitizeState(raw: unknown): GameState {
  const base = initialState();
  if (!raw || typeof raw !== "object") return base;
  const saved = raw as Partial<GameState>;
  const snuggleDay = sanitizeDay(saved.snuggleDay);
  return {
    stardust: Math.max(0, Math.floor(asNumber(saved.stardust, base.stardust))),
    pity: Math.max(0, Math.min(PITY_THRESHOLD, Math.floor(asNumber(saved.pity, 0)))),
    mochiDry: Math.max(0, Math.min(MOCHI_COLOR_PITY, Math.floor(asNumber(saved.mochiDry, 0)))),
    totalPulls: Math.max(0, Math.floor(asNumber(saved.totalPulls, 0))),
    lastFreeClaimAt: typeof saved.lastFreeClaimAt === "number" ? saved.lastFreeClaimAt : null,
    creatures: sanitizeCreatures(saved.creatures),
    mochiColors: sanitizeColors(saved.mochiColors),
    recent: sanitizeRecent(saved.recent),
    fresh: sanitizeFresh(saved.fresh),
    soundOn: saved.soundOn !== false,
    hapticsOn: saved.hapticsOn !== false,
    musicOn: saved.musicOn === true,
    playerName: sanitizeName(saved.playerName),
    lastGiftDay: sanitizeDay(saved.lastGiftDay),
    snuggleDay,
    snugglesToday: snuggleDay
      ? Math.max(0, Math.min(SNUGGLES_PER_DAY, Math.floor(asNumber(saved.snugglesToday, 0))))
      : 0,
    goalsClaimed: sanitizeGoals(saved.goalsClaimed),
    backupTipSeen: saved.backupTipSeen === true,
  };
}

export function freeBoxReady(state: GameState, now: number): boolean {
  return msUntilFreeBox(state, now) === 0;
}

/** Never longer than one cooldown, even if the device clock was set back. */
export function msUntilFreeBox(state: GameState, now: number): number {
  if (state.lastFreeClaimAt == null) return 0;
  return Math.max(0, Math.min(FREE_BOX_COOLDOWN_MS, FREE_BOX_COOLDOWN_MS - (now - state.lastFreeClaimAt)));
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

/** Once a calendar day. Returns null when today's gift is already collected. */
export function claimGift(state: GameState, now: number): GameState | null {
  if (!giftReady(state, now)) return null;
  return { ...state, stardust: state.stardust + DAILY_GIFT, lastGiftDay: dayKey(now) };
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
  if (snugglesLeft(state, now) === 0) return { state, gained: 0 };
  const today = dayKey(now);
  const used = state.snuggleDay === today ? state.snugglesToday : 0;
  return {
    state: { ...state, stardust: state.stardust + SNUGGLE_DUST, snuggleDay: today, snugglesToday: used + 1 },
    gained: SNUGGLE_DUST,
  };
}

export function canOpenBox(state: GameState, now: number): boolean {
  return freeBoxReady(state, now) || state.stardust >= BOX_COST;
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
};

export function albumStats(state: GameState): AlbumStats {
  const discovered = CREATURES.filter((creature) => (state.creatures[creature.id]?.poses.length ?? 0) > 0).length;
  const poses = CREATURES.reduce((sum, creature) => sum + (state.creatures[creature.id]?.poses.length ?? 0), 0);
  const colors = MOCHI_COLORS.filter((color) => (state.mochiColors[color.id] ?? 0) > 0).length;
  const poseTotal = CREATURES.length * 2;
  const colorTotal = MOCHI_COLORS.length;
  const album = poses + colors;
  const albumTotal = poseTotal + colorTotal;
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

function tierFromRoll(roll: number): Tier {
  let cursor = 0;
  for (const rate of RATES) {
    cursor += rate.chance;
    if (roll < cursor) return rate.tier;
  }
  return "legendary";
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
  mochi: boolean;
  pityTriggered: boolean;
}): string {
  if (input.pityTriggered && input.isNewCreature) return "The box kept its promise";
  if (input.isNewCreature) return "New friend!";
  if (input.mochi && input.isNewColor) return "New color!";
  if (input.isNewPose) return "New look!";
  if (input.pityTriggered) return "Pity sparkle";
  return "Already snuggled";
}

export function performPull(state: GameState, rng: () => number, now: number): PullOutcome | null {
  const usedFreeBox = freeBoxReady(state, now);
  if (!usedFreeBox && state.stardust < BOX_COST) return null;

  let tier = tierFromRoll(rng());
  let pityTriggered = false;
  if (state.pity + 1 >= PITY_THRESHOLD && (tier === "common" || tier === "rare")) {
    pityTriggered = true;
    tier = rng() < PITY_LEGENDARY_CHANCE ? "legendary" : "epic";
  }

  const pool = creaturesInTier(tier);
  const source = pool.length > 0 ? pool : CREATURES;
  const creature = source[Math.min(source.length - 1, Math.floor(rng() * source.length))];
  const pose: Pose = rng() < 0.5 ? 1 : 2;
  const mochiColor = creature.id === MOCHI_ID ? rollMochiColor(state, rng()) : undefined;

  const previous = state.creatures[creature.id];
  const hadCreature = (previous?.poses.length ?? 0) > 0;
  const hadPose = previous?.poses.includes(pose) ?? false;
  const hadColor = mochiColor ? (state.mochiColors[mochiColor.id] ?? 0) > 0 : false;

  let stardustGained = SPARKLE_DUST;
  if (!hadCreature) stardustGained += NEW_FRIEND_BONUS;
  if (mochiColor) {
    if (hadColor) stardustGained += mochiColor.rare ? DUPE_STARDUST.rare : DUPE_STARDUST.common;
  } else if (hadPose) {
    stardustGained += DUPE_STARDUST[tier];
  }

  const cost = usedFreeBox ? 0 : BOX_COST;
  const poses = [...new Set([...(previous?.poses ?? []), pose])].sort() as Pose[];
  const fresh = [...state.fresh];
  if (!hadCreature) fresh.push(`c:${creature.id}`);
  if (!hadPose) fresh.push(`p:${creature.id}:${pose}`);
  if (mochiColor && !hadColor) fresh.push(`m:${mochiColor.id}`);

  const next: GameState = {
    ...state,
    stardust: state.stardust - cost + stardustGained,
    pity: tier === "epic" || tier === "legendary" ? 0 : state.pity + 1,
    mochiDry: mochiColor ? (hadColor ? Math.min(MOCHI_COLOR_PITY, state.mochiDry + 1) : 0) : state.mochiDry,
    totalPulls: state.totalPulls + 1,
    lastFreeClaimAt: usedFreeBox ? now : state.lastFreeClaimAt,
    creatures: {
      ...state.creatures,
      [creature.id]: { poses, pulls: (previous?.pulls ?? 0) + 1 },
    },
    mochiColors: mochiColor
      ? { ...state.mochiColors, [mochiColor.id]: (state.mochiColors[mochiColor.id] ?? 0) + 1 }
      : state.mochiColors,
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
      isNewCreature: !hadCreature,
      isNewPose: !hadPose,
      isNewColor: mochiColor ? !hadColor : false,
      stardustGained,
      pityTriggered,
      usedFreeBox,
      headline: headlineFor({
        isNewCreature: !hadCreature,
        isNewPose: !hadPose,
        isNewColor: mochiColor ? !hadColor : false,
        mochi: Boolean(mochiColor),
        pityTriggered,
      }),
    },
  };
}

export function forgetFresh(state: GameState, keys: string[]): GameState {
  if (keys.length === 0) return state;
  const drop = new Set(keys);
  return { ...state, fresh: state.fresh.filter((key) => !drop.has(key)) };
}

export function colorIsRare(id: string | undefined): boolean {
  return id ? (mochiById(id)?.rare ?? false) : false;
}
