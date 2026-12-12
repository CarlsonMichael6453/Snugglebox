import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  BOX_COST,
  DAILY_GIFT,
  DUPE_STARDUST,
  FREE_BOX_COOLDOWN_MS,
  GAME_NAME,
  MOCHI_COLOR_PITY,
  RATES,
  PITY_THRESHOLD,
  SNUGGLES_PER_DAY,
  SNUGGLE_DUST,
  SPARKLE_DUST,
} from "../config.ts";
import { CREATURES, MOCHI_COLORS, MOCHI_ID, creatureById } from "../data/creatures.ts";
import { ACCESSORIES, BOND_MAX, accessoryUnlocked, shelfLimit } from "./accessories.ts";
import { ALBUM_TOTAL, albumSlots } from "./collectibles.ts";
import { CLASSIC_MOCHI_ID, CRAFT_COST, ROOM_THEMES, VARIANT_CRAFT_COST } from "./shop.ts";
import { BAKERY_POOL, BOXES, STARLIGHT_POOL, boxById, duplicateReturn } from "./boxes.ts";
import {
  GOALS,
  HIDDEN_PAL_NAME,
  NAME_LIMIT,
  STREAK_REWARDS,
  albumGoalCrossed,
  albumStats,
  bonusBoxesLeft,
  buyCosmetic,
  buyRoom,
  canOpenBox,
  cooldownMs,
  craftPal,
  craftVariant,
  daysToFinishAlbum,
  clampName,
  claimGift,
  claimGoal,
  dayKey,
  equipAccessory,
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
  previousDayKey,
  rareColorShare,
  sanitizeName,
  sanitizeState,
  selectBox,
  selectRoom,
  setCozyPass,
  snuggle,
  snugglesLeft,
  streakView,
  toggleShelf,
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

assert.equal(canOpenBox(initialState(), 1_000), true);
// The color promise is about pity, not about whether the wallet can pay for nineteen boxes.
let state = { ...initialState(), stardust: 10_000 };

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
assert.equal(giftedAgain.streak, 2);
assert.equal(giftedAgain.stardust, beforeGift.stardust + DAILY_GIFT + STREAK_REWARDS[1].stardust);
assert.equal(previousDayKey("2026-12-12"), "2026-12-11");
assert.equal(previousDayKey("2026-03-01"), "2026-02-28");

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
  const variants: GameState["variants"] = {};
  let left = stickers;
  for (const slot of albumSlots()) {
    if (left <= 0) break;
    if (slot.kind === "pal") {
      creatures[slot.creatureId] = { poses: [1], pulls: 1 };
    } else if (slot.kind === "mochi") {
      mochiColors[slot.colorId] = 1;
      creatures[MOCHI_ID] = creatures[MOCHI_ID] ?? { poses: [1], pulls: 1 };
    } else {
      variants[slot.creatureId] = { ...variants[slot.creatureId], [slot.variantId]: 1 };
      creatures[slot.creatureId] = creatures[slot.creatureId] ?? { poses: [1], pulls: 1 };
    }
    left -= 1;
  }
  assert.equal(left, 0, "the album is not that big");
  return { ...initialState(), creatures, mochiColors, variants };
}
const albumTotal = albumStats(initialState()).albumTotal;
assert.equal(albumTotal, 62);
assert.equal(albumTotal, ALBUM_TOTAL);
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
assert.deepEqual(back.state.variants, traveller.variants);
assert.deepEqual(back.state.glimmers, traveller.glimmers);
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

// ---- Themed boxes, streaks, bonds, shelf, and save migration ----

assert.equal(CREATURES.length, 33);
assert.equal(HIDDEN_PAL_NAME, "???");
const palsPhrase = `${CREATURES.length} cuddly pals`;
const html = readFileSync(new URL("../../public/index.html", import.meta.url), "utf8");
const manifest = readFileSync(new URL("../../public/manifest.json", import.meta.url), "utf8");
assert.ok(html.includes(palsPhrase), "the page description should match the pal count");
assert.equal(html.includes("29 cuddly"), false);
assert.equal(GAME_NAME, "FuzPalz");
assert.ok(html.includes('content="FuzPalz"'), "the page title tags should use the app name");
assert.ok(html.includes("FuzPalz needs JavaScript"));
assert.ok(html.includes('href="/Snugglebox/manifest.json"'), "the Pages path stays /Snugglebox");
assert.ok(manifest.includes(palsPhrase));
assert.ok(manifest.includes('"name": "FuzPalz"'));
assert.ok(manifest.includes('"short_name": "FuzPalz"'));
assert.ok(manifest.includes('"/Snugglebox/"'));

for (const box of BOXES) {
  const sum = box.rates.reduce((total, rate) => total + rate.chance, 0);
  assert.equal(Math.round(sum * 1000), 1000, `${box.id} rates must sum to 1`);
  assert.ok(duplicateReturn(box.rates) < box.cost * 0.9, `${box.id} pays for itself on duplicates`);
  if (box.pool) {
    for (const id of box.pool) assert.ok(creatureById(id), `${box.id} lists an unknown pal ${id}`);
    for (const rate of box.rates) {
      if (rate.chance === 0) continue;
      const have = box.pool.some((id) => creatureById(id)?.tier === rate.tier);
      assert.ok(have, `${box.id} posts ${rate.tier} odds with no pal of that rarity`);
    }
  }
}
assert.ok(BAKERY_POOL.includes("mochi-bun") && BAKERY_POOL.includes("toastie") && BAKERY_POOL.includes("sorbet"));
assert.ok(BAKERY_POOL.includes("miso") && BAKERY_POOL.includes("marsh-mellow") && BAKERY_POOL.includes("pancake-the-otter"));
assert.ok(STARLIGHT_POOL.includes("lumi") && STARLIGHT_POOL.includes("nebby") && STARLIGHT_POOL.includes("celeste"));
assert.ok(STARLIGHT_POOL.includes("cloudpaw") && STARLIGHT_POOL.includes("frostfluff") && STARLIGHT_POOL.includes("goldie-dragonling"));

const bakeryPull = performPull(
  { ...initialState(), selectedBox: "bakery", stardust: 10_000, lastFreeClaimAt: 1 },
  zeros(),
  9_000,
);
assert.ok(bakeryPull);
assert.ok(BAKERY_POOL.includes(bakeryPull.presentation.creatureId as (typeof BAKERY_POOL)[number]));
assert.equal(bakeryPull.state.stardust, 10_000 - boxById("bakery").cost + bakeryPull.presentation.stardustGained);

const brokeBakery = performPull({ ...initialState(), selectedBox: "bakery", stardust: 0 }, zeros(), 9_000);
assert.equal(brokeBakery, null, "a themed box does not spend the classic free box");

let goldenCommons = 0;
for (let i = 0; i < 100; i += 1) {
  const roll = i / 100;
  let calls = 0;
  const outcome = performPull(
    { ...initialState(), selectedBox: "golden", stardust: 100_000, lastFreeClaimAt: 1, pity: 0 },
    () => {
      calls += 1;
      return calls === 1 ? roll : 0;
    },
    9_100 + i,
  );
  assert.ok(outcome);
  if (outcome.presentation.tier === "common") goldenCommons += 1;
  assert.equal(outcome.state.stardust, 100_000 - 250 + outcome.presentation.stardustGained);
}
assert.equal(goldenCommons, 0, "the golden box never drops a common");

const ticketed = performPull(
  { ...initialState(), selectedBox: "golden", stardust: 0, goldenTickets: 1, lastFreeClaimAt: 0 },
  zeros(),
  9_500,
);
assert.ok(ticketed);
assert.equal(ticketed.presentation.usedFreeBox, false);
assert.equal(ticketed.state.goldenTickets, 0);
assert.ok(ticketed.state.stardust > 0, "a ticket still pays the sprinkle");

let themed = initialState();
for (const id of ["bakery", "starlight", "golden"] as const) {
  const pool = boxById(id).pool;
  for (let i = 0; i < 400; i += 1) {
    const outcome = performPull(
      { ...themed, selectedBox: id, stardust: 100_000, lastFreeClaimAt: 1, pity: 0 },
      Math.random,
      20_000 + i,
    );
    assert.ok(outcome);
    if (pool) assert.ok(pool.includes(outcome.presentation.creatureId), `${id} dropped ${outcome.presentation.creatureId}`);
    themed = outcome.state;
  }
}

// Seven days in a row, then a miss.
let streakState = initialState();
let cursor = morning;
for (let day = 1; day <= 7; day += 1) {
  const next = claimGift(streakState, cursor);
  assert.ok(next);
  assert.equal(next.streak, day);
  assert.equal(next.goldenTickets, day === 7 ? 1 : 0);
  const view = streakView(next, cursor);
  assert.equal(view.claimedToday, true);
  assert.equal(view.filled, ((day - 1) % 7) + 1);
  streakState = next;
  const [year, month, date] = dayKey(cursor).split("-").map(Number);
  cursor = new Date(year, month - 1, date + 1, 9).getTime();
}
assert.equal(giftReady(streakState, cursor), true);
const weekTwo = claimGift(streakState, cursor);
assert.ok(weekTwo);
assert.equal(weekTwo.streak, 8);
assert.equal(weekTwo.goldenTickets, 1, "day 1 of the next week is stardust, not another golden box");
assert.equal(streakView(weekTwo, cursor).filled, 1);
const skipped = new Date(2026, 11, 12 + 10, 9).getTime();
const restarted = claimGift(weekTwo, skipped);
assert.ok(restarted);
assert.equal(restarted.streak, 1);
assert.equal(claimGift(restarted, skipped), null);

// Snuggles fill hearts. After the meter is full and the day's dust is gone, nothing changes.
let bonded = withFriends(2);
const pal = CREATURES[0].id;
const other = CREATURES[1].id;
for (let i = 0; i < BOND_MAX; i += 1) {
  const result = snuggle(bonded, pal, morning + i);
  assert.equal(result.gained, SNUGGLE_DUST);
  bonded = result.state;
}
assert.equal(bonded.bonds[pal], BOND_MAX);
assert.equal(snuggle(bonded, pal, morning + 20).state, bonded);
const stillFriends = snuggle(bonded, other, morning + 21);
assert.equal(stillFriends.gained, 0, "the dust cap still holds");
assert.equal(stillFriends.state.bonds[other], 1);
assert.equal(stillFriends.state.stardust, bonded.stardust);
for (const item of ACCESSORIES) {
  assert.equal(accessoryUnlocked(item.id, item.hearts - 1), false);
  assert.equal(accessoryUnlocked(item.id, item.hearts), true);
}
assert.equal(equipAccessory(bonded, pal, "star-crown").accessories[pal], "star-crown");
const newbie = withFriends(1);
assert.equal(equipAccessory(newbie, pal, "star-crown"), newbie, "a locked accessory stays off");
const bare = equipAccessory(equipAccessory(bonded, pal, "tiny-bow"), pal, null);
assert.equal(bare.accessories[pal], undefined);

const shelved = toggleShelf(toggleShelf(withFriends(3), CREATURES[0].id), CREATURES[0].id);
assert.deepEqual(shelved.shelf, []);
let shelf = withFriends(8);
for (let i = 0; i < 6; i += 1) shelf = toggleShelf(shelf, CREATURES[i].id);
assert.equal(shelf.shelf.length, 5);
assert.equal(toggleShelf(initialState(), pal).shelf.length, 0);
assert.equal(selectBox(initialState(), "starlight").selectedBox, "starlight");
assert.equal(selectBox(initialState(), "nope").selectedBox, "classic");

// Older saves keep their pals and grow the new fields instead of dropping progress.
const vintage = sanitizeState({
  stardust: 480,
  totalPulls: 12,
  playerName: "Mia",
  pity: 4,
  lastGiftDay: "2026-12-12",
  creatures: { miso: { poses: [1, 2], pulls: 2 }, toastie: { poses: [1], pulls: 1 } },
  mochiColors: { vanilla: 3 },
  goalsClaimed: ["friends-5"],
});
assert.equal(vintage.stardust, 480);
assert.equal(vintage.pity, 4);
assert.equal(vintage.playerName, "Mia");
assert.deepEqual(vintage.creatures.miso, { poses: [1, 2], pulls: 2 });
assert.equal(vintage.mochiColors.vanilla, 3);
assert.deepEqual(vintage.goalsClaimed, ["friends-5"]);
assert.equal(vintage.selectedBox, "classic");
assert.equal(vintage.streak, 1, "a gift already collected counts as day 1");
assert.equal(vintage.goldenTickets, 0);
assert.deepEqual(vintage.bonds, {});
assert.deepEqual(vintage.shelf, []);
assert.equal(sanitizeState({ streak: 4, lastGiftDay: null }).streak, 4);
assert.deepEqual(sanitizeState({ shelf: ["nobody", "miso", "miso"], creatures: {} }).shelf, []);
const worn = sanitizeState({
  creatures: { celeste: { poses: [1], pulls: 1 } },
  bonds: { celeste: 2, toastie: 5 },
  accessories: { celeste: "star-crown", toastie: "tiny-bow" },
  shelf: ["celeste", "toastie"],
});
assert.equal(worn.accessories.celeste, undefined, "a crown needs five hearts");
assert.equal(worn.bonds.toastie, undefined, "bonds only stick to pals you have met");
assert.deepEqual(worn.shelf, ["celeste"]);
assert.equal(worn.accessories["tiny-bow"], undefined);

const keeper: GameState = {
  ...withFriends(3),
  playerName: "Pip",
  stardust: 80,
  selectedBox: "bakery",
  streak: 6,
  lastGiftDay: "2026-12-11",
  goldenTickets: 2,
  bonds: { [CREATURES[0].id]: 5 },
  accessories: { [CREATURES[0].id]: "star-crown" },
  shelf: [CREATURES[0].id, CREATURES[1].id],
};
const keeperCode = encodeSave(keeper);
const keeperBack = decodeSave(keeperCode);
assert.ok(keeperBack.ok);
assert.equal(keeperBack.state.selectedBox, "bakery");
assert.equal(keeperBack.state.streak, 6);
assert.equal(keeperBack.state.goldenTickets, 2);
assert.equal(keeperBack.state.bonds[CREATURES[0].id], 5);
assert.equal(keeperBack.state.accessories[CREATURES[0].id], "star-crown");
assert.deepEqual(keeperBack.state.shelf, [CREATURES[0].id, CREATURES[1].id]);
assert.equal(encodeSave(keeperBack.state), keeperCode);

// Wish Craft, rooms, shop cosmetics, Cozy Pass, and the bonus box.
const richDust = { ...initialState(), stardust: 5_000 };
const craftedMiso = craftPal(richDust, "miso", morning);
assert.ok(craftedMiso);
assert.equal(craftedMiso.state.stardust, 5_000 - CRAFT_COST.common);
assert.deepEqual(craftedMiso.state.creatures.miso.poses, [1]);
assert.equal(craftedMiso.presentation.headline, "Crafted with care");
assert.equal(craftPal(craftedMiso.state, "miso", morning), null, "an owned pal cannot be crafted again");
const craftedMochi = craftPal(richDust, MOCHI_ID, morning);
assert.ok(craftedMochi);
assert.equal(craftedMochi.presentation.mochiColorId, CLASSIC_MOCHI_ID);
assert.equal(craftedMochi.state.mochiColors[CLASSIC_MOCHI_ID], 1);
assert.equal(craftPal({ ...initialState(), stardust: 10 }, "celeste", morning), null);
const craftedLegend = craftPal({ ...initialState(), stardust: CRAFT_COST.legendary }, "celeste", morning);
assert.ok(craftedLegend);
assert.equal(craftedLegend.state.stardust, 0);
assert.equal(craftedLegend.presentation.tier, "legendary");

assert.equal(buyRoom({ ...initialState(), stardust: 0 }, "bakery"), null);
const kitchen = buyRoom({ ...initialState(), stardust: 400 }, "bakery");
assert.ok(kitchen);
assert.equal(kitchen.stardust, 150);
assert.deepEqual(kitchen.rooms, ["bakery"]);
assert.equal(selectRoom(kitchen, "bakery").room, "bakery");
assert.equal(selectRoom(initialState(), "starry").room, "pastel", "a locked room cannot be selected");
assert.equal(buyRoom(initialState(), "pastel"), null);

const flowers = buyCosmetic({ ...initialState(), stardust: 200 }, "flower-crown");
assert.ok(flowers);
assert.equal(flowers.stardust, 80);
assert.deepEqual(flowers.cosmetics, ["flower-crown"]);
const bareFriend = withFriends(1);
assert.equal(equipAccessory(bareFriend, pal, "flower-crown"), bareFriend, "a shop accessory stays off until it is bought");
const crowned = equipAccessory({ ...flowers, creatures: bareFriend.creatures }, pal, "flower-crown");
assert.equal(crowned.accessories[pal], "flower-crown");

const supporter = setCozyPass(initialState(), true);
assert.equal(cooldownMs(supporter), FREE_BOX_COOLDOWN_MS / 2);
assert.equal(shelfLimit(true), 6);
assert.equal(shelfLimit(false), 5);
let bigShelf = { ...withFriends(8), cozyPass: true };
for (let i = 0; i < 7; i += 1) bigShelf = toggleShelf(bigShelf, CREATURES[i].id);
assert.equal(bigShelf.shelf.length, 6);
const tucked = setCozyPass(bigShelf, false);
assert.equal(tucked.cozyPass, false);
assert.equal(tucked.shelf.length, 5);
assert.equal(cooldownMs(tucked), FREE_BOX_COOLDOWN_MS);

let bonusState = initialState();
for (let i = 0; i < 3; i += 1) {
  const pull = performPull(bonusState, zeros(), morning, { bonus: true });
  assert.ok(pull);
  assert.equal(pull.presentation.usedFreeBox, false);
  assert.equal(pull.state.lastFreeClaimAt, null, "a bonus box does not spend the free-box timer");
  bonusState = pull.state;
}
assert.equal(bonusState.bonusBoxesToday, 3);
assert.equal(bonusBoxesLeft(bonusState, morning), 0);
assert.equal(performPull(bonusState, zeros(), morning, { bonus: true }), null);
assert.equal(bonusBoxesLeft(bonusState, nextMorning), 3);

const migratedShop = sanitizeState({ stardust: 20, playerName: "Pip" });
assert.equal(ROOM_THEMES.length, 8);
assert.equal(ROOM_THEMES[0].id, "pastel");
assert.equal(ROOM_THEMES[0].name, "Cozy Living Room");
assert.equal(ROOM_THEMES[0].cost, 0);
assert.equal(ROOM_THEMES.find((room) => room.id === "bakery")?.cost, 250);
assert.equal(ROOM_THEMES.find((room) => room.id === "starry")?.cost, 300);
assert.equal(ROOM_THEMES.find((room) => room.id === "garden")?.cost, 300);
assert.equal(ROOM_THEMES.find((room) => room.id === "beach")?.name, "Sunset Beach Patio");
assert.equal(ROOM_THEMES.find((room) => room.id === "treehouse")?.name, "Treehouse Nook");
assert.equal(ROOM_THEMES.find((room) => room.id === "cabin")?.cost, 350);
assert.equal(ROOM_THEMES.find((room) => room.id === "rainbow")?.cost, 350);
const beach = buyRoom({ ...initialState(), stardust: 300 }, "beach");
assert.ok(beach);
assert.equal(selectRoom(beach, "beach").room, "beach");
assert.equal(creatureById("nebby")?.id, "nebby");
assert.equal(creatureById("nebby")?.name, "Cosmo");
assert.equal(creatureById("marsh-mellow")?.id, "marsh-mellow");
assert.equal(creatureById("marsh-mellow")?.name, "Fluffmallow");
assert.equal(migratedShop.room, "pastel");
assert.equal(migratedShop.cozyPass, false);
assert.deepEqual(migratedShop.cosmetics, []);
assert.deepEqual(migratedShop.rooms, []);
assert.deepEqual(sanitizeState({ cosmetics: ["flower-crown", "nope"] }).cosmetics, ["flower-crown"]);

// Old saves keep the pal, and Classic is filled in so the flavor they already had stays unlocked.
const vintagePal = sanitizeState({
  stardust: 80,
  creatures: {
    sorbet: { poses: [1], pulls: 2 },
    toastie: { poses: [1, 2], pulls: 3 },
    "marsh-mellow": { poses: [2], pulls: 1 },
  },
  mochiColors: { vanilla: 2, sakura: 1 },
});
assert.equal(vintagePal.variants.sorbet?.classic, 1);
assert.equal(vintagePal.variants.toastie?.classic, 1);
assert.equal(vintagePal.variants["marsh-mellow"]?.classic, 1);
assert.equal(vintagePal.mochiColors.vanilla, 2);
assert.equal(vintagePal.mochiColors.sakura, 1);
assert.deepEqual(vintagePal.glimmers, []);
const mangoOnly = sanitizeState({
  creatures: { sorbet: { poses: [1], pulls: 1 } },
  variants: { sorbet: { mango: 2 } },
});
assert.equal(mangoOnly.variants.sorbet?.mango, 2);
assert.equal(mangoOnly.variants.sorbet?.classic, undefined);

const craftedSorbet = craftPal({ ...initialState(), stardust: 800 }, "sorbet", morning);
assert.ok(craftedSorbet);
assert.equal(craftedSorbet.presentation.variantId, "classic");
const mango = craftVariant(craftedSorbet.state, "sorbet", "mango", morning);
assert.ok(mango);
assert.equal(mango.state.variants.sorbet?.mango, 1);
assert.equal(mango.state.stardust, 800 - CRAFT_COST.rare - VARIANT_CRAFT_COST.rare);
assert.equal(craftVariant(mango.state, "sorbet", "mango", morning), null, "a flavor is crafted once");
assert.equal(craftVariant({ ...initialState(), stardust: 800 }, "toastie", "cinnamon", morning), null, "meet the pal before a flavor");
const toasted = craftPal({ ...initialState(), stardust: VARIANT_CRAFT_COST.common + CRAFT_COST.common }, "toastie", morning);
assert.ok(toasted);
const cinnamon = craftVariant(toasted.state, "toastie", "cinnamon", morning);
assert.ok(cinnamon);
assert.equal(cinnamon.state.stardust, 0);

let glimmerCalls = 0;
const glimmerOn = performPull(initialState(), () => {
  glimmerCalls += 1;
  return glimmerCalls === 5 ? 0.049 : 0;
}, morning);
assert.ok(glimmerOn);
assert.equal(glimmerOn.presentation.glimmer, true);
assert.equal(glimmerOn.presentation.isNewGlimmer, true);
assert.equal(glimmerOn.state.glimmers.length, 1);
glimmerCalls = 0;
const glimmerOff = performPull(initialState(), () => {
  glimmerCalls += 1;
  return glimmerCalls === 5 ? 0.05 : 0;
}, morning);
assert.ok(glimmerOff);
assert.equal(glimmerOff.presentation.glimmer, false);
assert.deepEqual(glimmerOff.state.glimmers, []);

const pace: number[] = [];
for (let seed = 1; seed <= 24; seed += 1) pace.push(daysToFinishAlbum(seed));
const paceAverage = pace.reduce((sum, day) => sum + day, 0) / pace.length;
assert.ok(
  paceAverage >= 26 && paceAverage <= 34,
  `a steady player finishes the 62 collectibles in ${paceAverage.toFixed(1)} days; keep that near 30`,
);

console.log("logic ok", counts);
