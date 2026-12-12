import assert from "node:assert/strict";
import {
  BOX_COST,
  DAILY_GIFT,
  DUPE_STARDUST,
  FREE_BOX_COOLDOWN_MS,
  MOCHI_COLOR_PITY,
  RATES,
  PITY_THRESHOLD,
  SNUGGLES_PER_DAY,
  SNUGGLE_DUST,
  SPARKLE_DUST,
} from "../config.ts";
import { CREATURES, MOCHI_COLORS, MOCHI_ID } from "../data/creatures.ts";
import {
  GOALS,
  NAME_LIMIT,
  albumGoalCrossed,
  albumStats,
  canOpenBox,
  clampName,
  claimGift,
  claimGoal,
  dayKey,
  giftReady,
  goalById,
  goalProgress,
  goalReached,
  goalsReady,
  healClock,
  initialState,
  msUntilFreeBox,
  palsTitle,
  performPull,
  rareColorShare,
  sanitizeName,
  sanitizeState,
  snuggle,
  snugglesLeft,
  type GameState,
  type Pose,
} from "./logic.ts";
import { decodeSave, encodeSave } from "./saveCode.ts";

const FREE_WAIT = 1000;

const rateSum = RATES.reduce((sum, rate) => sum + rate.chance, 0);
assert.equal(Math.round(rateSum * 1000), 1000, "rates must sum to 1");

// Boxes must never pay for themselves, even when every pull is a duplicate, or
// long-time players end up with endless boxes. Pity adds a few extra Epics, hence the margin.
const allDupesReturn = SPARKLE_DUST + RATES.reduce((sum, rate) => sum + rate.chance * DUPE_STARDUST[rate.tier], 0);
assert.ok(
  allDupesReturn < BOX_COST * 0.9,
  `an all-duplicates box returns ✦${allDupesReturn.toFixed(1)} on average; keep it well under ✦${BOX_COST}`,
);

function zeros(): () => number {
  return () => 0;
}

let state = initialState();
assert.equal(canOpenBox(state, 1_000), true);

// With every roll at zero the box keeps giving a common Mochi Bun. The color roll
// says Vanilla, but every MOCHI_COLOR_PITY-th Mochi in a row of repeats is a new color.
const colorOrder: string[] = [];
for (let i = 0; i < PITY_THRESHOLD - 1; i += 1) {
  const outcome = performPull(state, zeros(), 1_000 + i);
  assert.ok(outcome);
  assert.equal(outcome.presentation.tier, "common");
  assert.equal(outcome.presentation.creatureId, MOCHI_ID);
  const promised = i > 0 && i % MOCHI_COLOR_PITY === 0;
  if (promised) {
    assert.equal(outcome.presentation.isNewColor, true, `pull ${i + 1} should bring a promised new color`);
    assert.equal(outcome.state.mochiDry, 0);
  } else {
    assert.equal(outcome.presentation.mochiColorId, "vanilla");
  }
  if (outcome.presentation.isNewColor) colorOrder.push(outcome.presentation.mochiColorId!);
  state = outcome.state;
}
assert.equal(state.pity, PITY_THRESHOLD - 1);
assert.deepEqual(colorOrder, MOCHI_COLORS.slice(0, colorOrder.length).map((color) => color.id));

// The promise only ever picks a color the player is missing, rare ones included.
const allButSakura = Object.fromEntries(MOCHI_COLORS.filter((color) => color.id !== "sakura").map((color) => [color.id, 1]));
const almost: GameState = { ...initialState(), mochiColors: allButSakura, mochiDry: MOCHI_COLOR_PITY - 1 };
const sakura = performPull(almost, zeros(), 1_000);
assert.ok(sakura);
assert.equal(sakura.presentation.mochiColorId, "sakura");
assert.equal(sakura.presentation.headline, "New friend!");
assert.equal(sakura.state.mochiDry, 0);
// Once every color is found, repeats are simply repeats and the counter stays bounded.
let complete = sakura.state;
for (let i = 0; i < 6; i += 1) complete = performPull({ ...complete, stardust: 10_000 }, zeros(), 2_000 + i)!.state;
assert.ok(complete.mochiDry <= MOCHI_COLOR_PITY);
assert.equal(sanitizeState({ mochiDry: 99 }).mochiDry, MOCHI_COLOR_PITY);
assert.equal(sanitizeState({ mochiDry: "x" }).mochiDry, 0);
assert.equal(sanitizeState({}).mochiDry, 0);
assert.ok(rareColorShare() > 0 && rareColorShare() < 0.05);

// Top up so this check is about pity, not about stardust.
const guaranteed = performPull({ ...state, stardust: 10_000 }, zeros(), 5_000);
assert.ok(guaranteed);
assert.equal(guaranteed.presentation.pityTriggered, true);
assert.ok(guaranteed.presentation.tier === "epic" || guaranteed.presentation.tier === "legendary");
assert.equal(guaranteed.state.pity, 0);
assert.equal(guaranteed.state.creatures[guaranteed.presentation.creatureId].poses.length > 0, true);

const broke: GameState = { ...initialState(), stardust: 0, lastFreeClaimAt: 0 };
assert.equal(canOpenBox(broke, FREE_WAIT), false);
assert.equal(performPull(broke, zeros(), FREE_WAIT), null);

const freeAgain = performPull(broke, zeros(), broke.lastFreeClaimAt! + 4 * 60 * 60 * 1000);
assert.ok(freeAgain);
assert.equal(freeAgain.presentation.usedFreeBox, true);

const counts = { common: 0, rare: 0, epic: 0, legendary: 0 };
let rolling = initialState();
const sample = 8000;
for (let i = 0; i < sample; i += 1) {
  rolling = { ...rolling, stardust: 100_000, lastFreeClaimAt: 1, pity: 0 };
  const outcome = performPull(rolling, Math.random, 10);
  assert.ok(outcome);
  counts[outcome.presentation.tier] += 1;
  if (outcome.presentation.creatureId === MOCHI_ID) {
    assert.ok(outcome.presentation.mochiColorId);
  } else {
    assert.equal(outcome.presentation.mochiColorId, undefined);
  }
}
for (const rate of RATES) {
  const seen = counts[rate.tier] / sample;
  assert.ok(Math.abs(seen - rate.chance) < 0.03, `${rate.tier} ${seen} vs ${rate.chance}`);
}

assert.equal(sanitizeName("  Michael  "), "Michael");
assert.equal(sanitizeName("A   very\nlong name that keeps going past the limit"), "A very long name tha");
assert.equal(sanitizeName(12), "");
assert.equal(palsTitle("Michael"), "Michael's Pals");
const named = sanitizeState({ playerName: "  Pip  ", stardust: 10 });
assert.equal(named.playerName, "Pip");
assert.equal(named.stardust, 10);
const kept = performPull({ ...initialState(), playerName: "Michael" }, zeros(), 1_000);
assert.ok(kept);
assert.equal(kept.state.playerName, "Michael");
assert.equal(initialState().playerName, "");

// A save from before Squishmallow Seal became Roly Seal keeps the friend, the "Just met" chip, and the new dot.
const oldSave = sanitizeState({
  creatures: { "squishmallow-seal": { poses: [2], pulls: 3 }, toastie: { poses: [1], pulls: 1 } },
  recent: [
    { creatureId: "squishmallow-seal", pose: 2, tier: "rare", at: 7 },
    { creatureId: "nobody-anymore", pose: 1, tier: "rare", at: 6 },
    { creatureId: "toastie", pose: 3, tier: "common", at: 5 },
    { creatureId: "mochi-bun", pose: 1, tier: "mythic", mochiColorId: "sakura", at: 4 },
  ],
  fresh: ["c:squishmallow-seal", "p:squishmallow-seal:2", "m:sakura"],
});
assert.deepEqual(oldSave.creatures["roly-seal"], { poses: [2], pulls: 3 });
assert.equal(oldSave.creatures["squishmallow-seal"], undefined);
assert.deepEqual(
  oldSave.recent.map((pull) => [pull.creatureId, pull.pose, pull.tier, pull.mochiColorId]),
  [
    ["roly-seal", 2, "rare", undefined],
    ["mochi-bun", 1, "common", "sakura"],
  ],
);
assert.deepEqual(oldSave.fresh, ["c:roly-seal", "p:roly-seal:2", "m:sakura"]);
assert.ok(CREATURES.some((creature) => creature.id === "roly-seal" && creature.name === "Roly Seal"));
assert.equal(CREATURES.some((creature) => /squishmallow/i.test(`${creature.id} ${creature.name}`)), false);

const discovered = albumStats(guaranteed.state);
assert.ok(discovered.discovered >= 1);
assert.equal(discovered.creatureTotal, CREATURES.length);
assert.equal(discovered.colorTotal, MOCHI_COLORS.length);

// The name box stops at the same length the save keeps, so nothing is cut after the fact.
assert.equal(clampName("Mia"), "Mia");
assert.equal(clampName("a".repeat(NAME_LIMIT + 8)), "a".repeat(NAME_LIMIT));
assert.equal(Array.from(clampName("🐻".repeat(NAME_LIMIT + 3))).length, NAME_LIMIT, "an emoji counts as one letter");
assert.equal(sanitizeName(clampName("a".repeat(NAME_LIMIT + 8))), "a".repeat(NAME_LIMIT));

// ---- Daily gift, snuggles, goals, clock healing and save codes ----

// Days are counted on the device's own calendar.
const morning = new Date(2026, 11, 12, 9, 30).getTime();
const lateNight = new Date(2026, 11, 12, 23, 59).getTime();
const nextMorning = new Date(2026, 11, 13, 0, 1).getTime();
assert.equal(dayKey(morning), "2026-12-12");
assert.equal(dayKey(lateNight), "2026-12-12");
assert.equal(dayKey(nextMorning), "2026-12-13");
assert.equal(dayKey(new Date(2027, 0, 5, 12).getTime()), "2027-01-05", "months and days are zero-padded");

// The gift pays once a calendar day.
const beforeGift = initialState();
assert.equal(giftReady(beforeGift, morning), true);
const gifted = claimGift(beforeGift, morning);
assert.ok(gifted);
assert.equal(gifted.stardust, beforeGift.stardust + DAILY_GIFT);
assert.equal(gifted.lastGiftDay, "2026-12-12");
assert.equal(giftReady(gifted, lateNight), false);
assert.equal(claimGift(gifted, lateNight), null, "a second gift on the same day pays nothing");
const giftedAgain = claimGift(gifted, nextMorning);
assert.ok(giftedAgain);
assert.equal(giftedAgain.stardust, beforeGift.stardust + DAILY_GIFT * 2);

function withFriends(count: number, poses: Pose[] = [1]): GameState {
  const creatures: GameState["creatures"] = {};
  for (const creature of CREATURES.slice(0, count)) creatures[creature.id] = { poses: [...poses], pulls: poses.length };
  return { ...initialState(), creatures };
}

// Snuggles pay for the first few each day, only for friends the player has met.
const petFriend = CREATURES[0].id;
const stranger = CREATURES[1].id;
let cuddly = withFriends(1);
assert.equal(snugglesLeft(cuddly, morning), SNUGGLES_PER_DAY);
const strangerSnuggle = snuggle(cuddly, stranger, morning);
assert.equal(strangerSnuggle.gained, 0, "a friend who hasn't been met pays nothing");
assert.equal(strangerSnuggle.state, cuddly);
for (let i = 0; i < SNUGGLES_PER_DAY; i += 1) {
  const result = snuggle(cuddly, petFriend, morning + i);
  assert.equal(result.gained, SNUGGLE_DUST);
  cuddly = result.state;
}
assert.equal(cuddly.stardust, initialState().stardust + SNUGGLE_DUST * SNUGGLES_PER_DAY);
assert.equal(snugglesLeft(cuddly, lateNight), 0);
const oneTooMany = snuggle(cuddly, petFriend, lateNight);
assert.equal(oneTooMany.gained, 0, "the sixth snuggle of the day is free of stardust");
assert.equal(oneTooMany.state, cuddly);
assert.equal(snugglesLeft(cuddly, nextMorning), SNUGGLES_PER_DAY, "snuggles come back with the new day");
const freshDay = snuggle(cuddly, petFriend, nextMorning);
assert.equal(freshDay.gained, SNUGGLE_DUST);
assert.equal(freshDay.state.snugglesToday, 1);
assert.equal(freshDay.state.snuggleDay, "2026-12-13");

// Goals: ids are unique, each pays once, and only when it is reached.
assert.equal(new Set(GOALS.map((goal) => goal.id)).size, GOALS.length, "goal ids must be unique");
for (const goal of GOALS) {
  assert.ok(goal.reward > 0 && goal.target > 0, `${goal.id} needs a reward and a target`);
  assert.equal(goalReached(goal, initialState()), false, `${goal.id} must not be reached on a new game`);
}
const fiveFriends = withFriends(5);
const friends5 = goalById("friends-5");
const friends10 = goalById("friends-10");
assert.ok(friends5 && friends10);
assert.equal(goalProgress(friends5, withFriends(4)), 4);
assert.equal(goalReached(friends5, withFriends(4)), false);
assert.equal(goalReached(friends5, fiveFriends), true);
assert.equal(goalProgress(friends5, withFriends(9)), 5, "progress never runs past the target");
assert.equal(goalReached(friends10, fiveFriends), false);
assert.ok(goalsReady(fiveFriends).some((goal) => goal.id === "friends-5"));
assert.equal(claimGoal(fiveFriends, "friends-10"), null, "a goal that isn't reached pays nothing");
assert.equal(claimGoal(fiveFriends, "no-such-goal"), null);
const paid = claimGoal(fiveFriends, "friends-5");
assert.ok(paid);
assert.equal(paid.stardust, fiveFriends.stardust + friends5.reward);
assert.deepEqual(paid.goalsClaimed, ["friends-5"]);
assert.equal(claimGoal(paid, "friends-5"), null, "a goal pays once");
assert.equal(goalsReady(paid).some((goal) => goal.id === "friends-5"), false);

const boxes10 = goalById("boxes-10");
assert.ok(boxes10);
assert.equal(goalReached(boxes10, { ...initialState(), totalPulls: 9 }), false);
assert.equal(goalReached(boxes10, { ...initialState(), totalPulls: 10 }), true);

const looks5 = goalById("looks-5");
assert.ok(looks5);
assert.equal(goalReached(looks5, withFriends(5)), false, "one look each is not both looks");
assert.equal(goalReached(looks5, withFriends(5, [1, 2])), true);

const everyFriend = goalById("friends-all");
assert.ok(everyFriend);
assert.equal(everyFriend.target, CREATURES.length);
assert.equal(goalReached(everyFriend, withFriends(CREATURES.length - 1)), false);
assert.equal(goalReached(everyFriend, withFriends(CREATURES.length)), true);

// Album goals use whole percent, rounded down, so none is paid a sticker early.
function withAlbum(stickers: number): GameState {
  const creatures: GameState["creatures"] = {};
  const mochiColors: GameState["mochiColors"] = {};
  let left = stickers;
  for (const creature of CREATURES) {
    if (left <= 0) break;
    const poses: Pose[] = left >= 2 ? [1, 2] : [1];
    creatures[creature.id] = { poses, pulls: poses.length };
    left -= poses.length;
  }
  for (const color of MOCHI_COLORS) {
    if (left <= 0) break;
    mochiColors[color.id] = 1;
    left -= 1;
  }
  assert.equal(left, 0, "the album is not that big");
  return { ...initialState(), creatures, mochiColors };
}
const albumTotal = albumStats(initialState()).albumTotal;
assert.equal(albumTotal, CREATURES.length * 2 + MOCHI_COLORS.length);
for (const percent of [25, 50, 75, 100]) {
  const goal = goalById(`album-${percent}`);
  assert.ok(goal, `album-${percent} goal is missing`);
  const needed = Math.ceil((albumTotal * percent) / 100);
  assert.equal(albumStats(withAlbum(needed)).album, needed);
  assert.equal(goalReached(goal, withAlbum(needed - 1)), false, `album-${percent} must wait for sticker ${needed}`);
  assert.equal(goalReached(goal, withAlbum(needed)), true, `album-${percent} is reached at sticker ${needed}`);
}
const quarter = Math.ceil(albumTotal / 4);
const half = Math.ceil(albumTotal / 2);
assert.equal(albumGoalCrossed(withAlbum(quarter - 2), withAlbum(quarter - 1)), null);
assert.equal(albumGoalCrossed(withAlbum(quarter - 1), withAlbum(quarter))?.id, "album-25");
assert.equal(albumGoalCrossed(withAlbum(quarter), withAlbum(quarter + 1)), null, "a celebration happens once");
assert.equal(albumGoalCrossed(withAlbum(half - 1), withAlbum(half))?.id, "album-50");
assert.equal(albumGoalCrossed(withAlbum(albumTotal - 1), withAlbum(albumTotal))?.id, "album-100");

// All the goals together are worth a known amount; change this number on purpose, not by accident.
assert.equal(GOALS.reduce((sum, goal) => sum + goal.reward, 0), 2375);

// A clock that was set forward and back can't leave the free box, gift or snuggles waiting for days.
const tomorrowKey = dayKey(morning + 3 * 24 * 60 * 60 * 1000);
const fromTheFuture: GameState = {
  ...initialState(),
  lastFreeClaimAt: morning + 5 * 24 * 60 * 60 * 1000,
  lastGiftDay: tomorrowKey,
  snuggleDay: tomorrowKey,
  snugglesToday: SNUGGLES_PER_DAY,
};
assert.equal(msUntilFreeBox(fromTheFuture, morning), FREE_BOX_COOLDOWN_MS, "the wait is never longer than one cooldown");
const healed = healClock(fromTheFuture, morning);
assert.equal(healed.lastFreeClaimAt, morning);
assert.equal(healed.lastGiftDay, dayKey(morning));
assert.equal(healed.snuggleDay, dayKey(morning));
assert.equal(giftReady(healed, nextMorning), true);
assert.equal(snugglesLeft(healed, nextMorning), SNUGGLES_PER_DAY);
const steady: GameState = { ...initialState(), lastFreeClaimAt: morning - 1000, lastGiftDay: dayKey(morning) };
assert.equal(healClock(steady, morning), steady, "a healthy save is left exactly as it is");
assert.equal(msUntilFreeBox(steady, morning), FREE_BOX_COOLDOWN_MS - 1000);
assert.equal(msUntilFreeBox(initialState(), morning), 0);
assert.equal(msUntilFreeBox(steady, morning + FREE_BOX_COOLDOWN_MS * 3), 0);

// Saves from before these features load cleanly, and odd values are tidied.
const oldStyle = sanitizeState({ stardust: 300, totalPulls: 12, playerName: "Mia" });
assert.equal(oldStyle.musicOn, false);
assert.equal(oldStyle.lastGiftDay, null);
assert.equal(oldStyle.snuggleDay, null);
assert.equal(oldStyle.snugglesToday, 0);
assert.deepEqual(oldStyle.goalsClaimed, []);
assert.equal(oldStyle.backupTipSeen, false);
assert.equal(giftReady(oldStyle, morning), true, "an old save gets today's gift");
const odd = sanitizeState({
  musicOn: "yes",
  lastGiftDay: "yesterday",
  snuggleDay: "2026-12-12",
  snugglesToday: 99,
  goalsClaimed: ["friends-5", "made-up-goal", "friends-5", 7],
  backupTipSeen: 1,
});
assert.equal(odd.musicOn, false);
assert.equal(odd.lastGiftDay, null);
assert.equal(odd.snugglesToday, SNUGGLES_PER_DAY);
assert.deepEqual(odd.goalsClaimed, ["friends-5"]);
assert.equal(odd.backupTipSeen, false);
assert.equal(sanitizeState({ snugglesToday: 3 }).snugglesToday, 0, "a count with no day starts over");

// A save code brings the whole collection back, on this device or another.
const traveller: GameState = {
  ...withAlbum(31),
  playerName: "Zoë 🐻",
  stardust: 345,
  pity: 7,
  mochiDry: 2,
  totalPulls: 64,
  lastFreeClaimAt: morning - 60_000,
  lastGiftDay: dayKey(morning),
  goalsClaimed: ["friends-5", "boxes-10"],
  soundOn: false,
  musicOn: true,
};
const code = encodeSave(traveller);
assert.match(code, /^SNUG1\.[A-Za-z0-9_-]+\.[a-z0-9]+$/, "a save code is plain letters, digits, dots, dashes and underscores");
const back = decodeSave(code);
assert.ok(back.ok);
assert.equal(back.state.playerName, "Zoë 🐻");
assert.equal(back.state.stardust, 345);
assert.equal(back.state.pity, 7);
assert.equal(back.state.mochiDry, 2);
assert.equal(back.state.totalPulls, 64);
assert.equal(back.state.lastFreeClaimAt, morning - 60_000);
assert.equal(back.state.lastGiftDay, dayKey(morning));
assert.deepEqual(back.state.goalsClaimed, ["friends-5", "boxes-10"]);
assert.deepEqual(back.state.creatures, traveller.creatures);
assert.deepEqual(back.state.mochiColors, traveller.mochiColors);
assert.deepEqual(albumStats(back.state), albumStats(traveller));
assert.equal(back.state.soundOn, true, "sound, music and haptics are not part of a code");
assert.equal(back.state.musicOn, false);
assert.equal(encodeSave(back.state), code, "a restored game writes the same code");

// Spaces and line breaks from a messy paste don't matter, and the prefix may arrive in any case.
const messy = decodeSave(`  ${code.slice(0, 20)}\n ${code.slice(20)}  `);
assert.ok(messy.ok);
assert.equal(messy.state.stardust, 345);
assert.ok(decodeSave(code.replace("SNUG1", "snug1")).ok);

// Broken, cut-short and foreign text is turned away with a reason, never loaded.
assert.deepEqual(decodeSave(""), { ok: false, reason: "empty" });
assert.deepEqual(decodeSave("   \n"), { ok: false, reason: "empty" });
assert.deepEqual(decodeSave("hello there"), { ok: false, reason: "not-a-code" });
assert.deepEqual(decodeSave("https://example.com/a.b.c"), { ok: false, reason: "not-a-code" });
assert.deepEqual(decodeSave(code.slice(0, code.length - 12)), { ok: false, reason: "damaged" }, "a code cut short is caught");
const middle = Math.floor(code.length / 2);
const swapped = code.slice(0, middle) + (code[middle] === "A" ? "B" : "A") + code.slice(middle + 1);
assert.deepEqual(decodeSave(swapped), { ok: false, reason: "damaged" }, "one changed letter is caught");
assert.deepEqual(decodeSave(code.slice(0, code.length - 3)), { ok: false, reason: "damaged" });
assert.deepEqual(decodeSave("SNUG1..x"), { ok: false, reason: "damaged" });
assert.deepEqual(decodeSave("SNUG1"), { ok: false, reason: "damaged" });

// A new game's code works too, and a code can't smuggle in impossible numbers.
const blank = decodeSave(encodeSave(initialState()));
assert.ok(blank.ok);
assert.equal(blank.state.stardust, initialState().stardust);
assert.deepEqual(blank.state.creatures, {});

console.log("logic ok", counts);
