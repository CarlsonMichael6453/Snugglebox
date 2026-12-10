import assert from "node:assert/strict";
import { BOX_COST, DUPE_STARDUST, MOCHI_COLOR_PITY, RATES, PITY_THRESHOLD, SPARKLE_DUST } from "../config.ts";
import { CREATURES, MOCHI_COLORS, MOCHI_ID } from "../data/creatures.ts";
import { albumStats, canOpenBox, initialState, palsTitle, performPull, rareColorShare, sanitizeName, sanitizeState, type GameState } from "./logic.ts";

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
console.log("logic ok", counts);
