import { CREATURES } from "@/data/creatures";
import { persistedVariants } from "@/game/collectibles";
import { sanitizeState, type GameState, type Pose } from "@/game/logic";

/**
 * A save code is the collection written out as one line of letters and
 * digits. The player copies it somewhere safe, or pastes it into FuzPalz
 * on another device, and the pals come back. Nothing is sent anywhere.
 *
 * Shape: SNUG1.<payload>.<check>. The check catches a code that was cut short
 * or mistyped. It is not a lock: this is a one-player game with nothing to buy.
 */
const PREFIX = "SNUG1";
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

type Packed = {
  n: string;
  s: number;
  p: number;
  m: number;
  t: number;
  f: number | null;
  /** Friend id to [looks found as a bit mask, times found]. */
  c: Record<string, [number, number]>;
  k: Record<string, number>;
  g: string[];
  d: string | null;
  /** Present only when the player has used a feature that isn't in an older code. */
  r?: number;
  gt?: number;
  b?: string;
  bd?: Record<string, number>;
  ac?: Record<string, string>;
  sh?: string[];
  rm?: string;
  rt?: string[];
  cs?: string[];
  cp?: boolean;
  by?: string | null;
  bn?: number;
  /** Mini-set flavor counts. Omitted when a save has none, so older codes still open. */
  vv?: Record<string, Record<string, number>>;
  gl?: string[];
  fc?: Record<string, string>;
  rv?: string[];
};

/** JSON stays valid when every character outside plain ASCII is written as \uXXXX. */
function toAscii(text: string): string {
  return text.replace(/[\u0080-\uffff]/g, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, "0")}`);
}

function encode64(ascii: string): string {
  let out = "";
  for (let i = 0; i < ascii.length; i += 3) {
    const a = ascii.charCodeAt(i);
    const hasB = i + 1 < ascii.length;
    const hasC = i + 2 < ascii.length;
    const b = hasB ? ascii.charCodeAt(i + 1) : 0;
    const c = hasC ? ascii.charCodeAt(i + 2) : 0;
    out += ALPHABET[a >> 2] + ALPHABET[((a & 3) << 4) | (b >> 4)];
    if (hasB) out += ALPHABET[((b & 15) << 2) | (c >> 6)];
    if (hasC) out += ALPHABET[c & 63];
  }
  return out;
}

function decode64(code: string): string | null {
  let out = "";
  let buffer = 0;
  let bits = 0;
  for (const char of code) {
    const value = ALPHABET.indexOf(char);
    if (value < 0) return null;
    buffer = ((buffer << 6) | value) & 0xfff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out += String.fromCharCode((buffer >> bits) & 255);
    }
  }
  return out;
}

/** A small fingerprint of the payload (FNV-1a), written in base 36. */
function fingerprint(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(36);
}

export function encodeSave(state: GameState): string {
  const creatures: Packed["c"] = {};
  for (const creature of CREATURES) {
    const progress = state.creatures[creature.id];
    if (!progress || progress.poses.length === 0) continue;
    const mask = (progress.poses.includes(1) ? 1 : 0) | (progress.poses.includes(2) ? 2 : 0);
    creatures[creature.id] = [mask, progress.pulls];
  }
  const packed: Packed = {
    n: state.playerName,
    s: state.stardust,
    p: state.pity,
    m: state.mochiDry,
    t: state.totalPulls,
    f: state.lastFreeClaimAt,
    c: creatures,
    k: state.mochiColors,
    g: state.goalsClaimed,
    d: state.lastGiftDay,
  };
  // Streak is always written. An older code that omits it is migrated in sanitizeState,
  // and writing 0 here keeps a restored backup identical to the code that made it.
  packed.r = state.streak;
  if (state.goldenTickets > 0) packed.gt = state.goldenTickets;
  if (state.selectedBox !== "classic") packed.b = state.selectedBox;
  if (Object.keys(state.bonds).length > 0) packed.bd = state.bonds;
  if (Object.keys(state.accessories).length > 0) packed.ac = state.accessories;
  if (state.shelf.length > 0) packed.sh = state.shelf;
  if (state.room !== "pastel") packed.rm = state.room;
  if (state.rooms.length > 0) packed.rt = state.rooms;
  if (state.cosmetics.length > 0) packed.cs = state.cosmetics;
  if (state.cozyPass) packed.cp = true;
  if (state.bonusBoxDay) packed.by = state.bonusBoxDay;
  if (state.bonusBoxesToday > 0) packed.bn = state.bonusBoxesToday;
  const flavors = persistedVariants(state);
  if (flavors) packed.vv = flavors;
  if (state.glimmers.length > 0) packed.gl = state.glimmers;
  if (Object.keys(state.focus).length > 0) packed.fc = state.focus;
  if (state.regularView.length > 0) packed.rv = state.regularView;
  const payload = encode64(toAscii(JSON.stringify(packed)));
  return `${PREFIX}.${payload}.${fingerprint(payload)}`;
}

export type DecodedSave =
  | { ok: true; state: GameState }
  | { ok: false; reason: "empty" | "not-a-code" | "damaged" };

/**
 * Reads a save code back into a game. Everything in it goes through
 * sanitizeState, so a hand-edited or broken code can't put the game in a
 * state it couldn't reach by playing. Sound, haptics and music are not part
 * of a code; whoever restores it keeps their own.
 */
export function decodeSave(input: string): DecodedSave {
  const code = input.replace(/\s+/g, "");
  if (!code) return { ok: false, reason: "empty" };
  const parts = code.split(".");
  if (parts[0].toUpperCase() !== PREFIX) return { ok: false, reason: "not-a-code" };
  // It starts like a save code, so a missing piece means it was cut short on the way here.
  if (parts.length !== 3) return { ok: false, reason: "damaged" };
  const [, payload, check] = parts;
  if (!payload || fingerprint(payload) !== check.toLowerCase()) return { ok: false, reason: "damaged" };
  const json = decode64(payload);
  if (json == null) return { ok: false, reason: "damaged" };
  try {
    const packed = JSON.parse(json) as Partial<Packed> | null;
    if (!packed || typeof packed !== "object") return { ok: false, reason: "damaged" };
    const creatures: Record<string, { poses: Pose[]; pulls: number }> = {};
    const rawCreatures = packed.c && typeof packed.c === "object" ? packed.c : {};
    for (const [id, entry] of Object.entries(rawCreatures)) {
      if (!Array.isArray(entry)) continue;
      const mask = typeof entry[0] === "number" ? entry[0] : 0;
      const poses: Pose[] = [];
      if (mask & 1) poses.push(1);
      if (mask & 2) poses.push(2);
      creatures[id] = { poses, pulls: typeof entry[1] === "number" ? entry[1] : poses.length };
    }
    const state = sanitizeState({
      playerName: packed.n,
      stardust: packed.s,
      pity: packed.p,
      mochiDry: packed.m,
      totalPulls: packed.t,
      lastFreeClaimAt: packed.f,
      creatures,
      mochiColors: packed.k,
      goalsClaimed: packed.g,
      lastGiftDay: packed.d,
      streak: packed.r,
      goldenTickets: packed.gt,
      selectedBox: packed.b,
      bonds: packed.bd,
      accessories: packed.ac,
      shelf: packed.sh,
      room: packed.rm,
      rooms: packed.rt,
      cosmetics: packed.cs,
      cozyPass: packed.cp,
      bonusBoxDay: packed.by,
      bonusBoxesToday: packed.bn,
      variants: packed.vv,
      glimmers: packed.gl,
      focus: packed.fc,
      regularView: packed.rv,
    });
    return { ok: true, state };
  } catch {
    return { ok: false, reason: "damaged" };
  }
}

export function saveCodeProblem(reason: "empty" | "not-a-code" | "damaged"): string {
  if (reason === "empty") return "Paste a save code first.";
  if (reason === "not-a-code") return "That doesn't look like a FuzPalz save code.";
  return "Part of that code is missing or changed. Copy the whole code and try again.";
}
