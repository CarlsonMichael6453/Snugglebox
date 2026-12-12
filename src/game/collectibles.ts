import { GLIMMER_CHANCE } from "@/config";
import { CREATURES, MOCHI_COLORS, MOCHI_ID, type MochiColor } from "@/data/creatures";
import { CLASSIC_VARIANT_ID, PAL_VARIANTS, variantById, type PalVariant } from "@/data/variants";
import { CLASSIC_MOCHI_ID, VARIANT_CRAFT_COST } from "@/game/shop";

/** The slice of a save the album and the sparkle finish read. */
export type CollectibleState = {
  creatures: Record<string, { poses: readonly number[] }>;
  mochiColors: Record<string, number>;
  variants: Record<string, Record<string, number>>;
  glimmers: readonly string[];
};

export type AlbumSlot =
  | { kind: "pal"; creatureId: string }
  | { kind: "mochi"; colorId: string }
  | { kind: "flavor"; creatureId: string; variantId: string };

/**
 * 62 non-Glimmer collectibles: every plain pal, all 20 Mochi colors, and every
 * mini-set flavor including Classic. That is the same set as 33 base pals
 * (plain pals + Vanilla + the four Classic flavors) plus 19 extra Mochi colors
 * plus the 10 new flavors.
 */
export function albumSlots(): AlbumSlot[] {
  const slots: AlbumSlot[] = [];
  for (const creature of CREATURES) {
    if (creature.id === MOCHI_ID) {
      for (const color of MOCHI_COLORS) slots.push({ kind: "mochi", colorId: color.id });
      continue;
    }
    const flavors = PAL_VARIANTS[creature.id];
    if (flavors) {
      for (const flavor of flavors) slots.push({ kind: "flavor", creatureId: creature.id, variantId: flavor.id });
      continue;
    }
    slots.push({ kind: "pal", creatureId: creature.id });
  }
  return slots;
}

export const ALBUM_TOTAL = albumSlots().length;

export function slotOwned(state: CollectibleState, slot: AlbumSlot): boolean {
  if (slot.kind === "pal") return (state.creatures[slot.creatureId]?.poses.length ?? 0) > 0;
  if (slot.kind === "mochi") return (state.mochiColors[slot.colorId] ?? 0) > 0;
  return (state.variants[slot.creatureId]?.[slot.variantId] ?? 0) > 0;
}

export function ownedCollectibles(state: CollectibleState): number {
  return albumSlots().reduce((sum, slot) => sum + (slotOwned(state, slot) ? 1 : 0), 0);
}

export function flavorCount(state: CollectibleState, creatureId: string): { owned: number; total: number } {
  const flavors = PAL_VARIANTS[creatureId] ?? [];
  const owned = flavors.filter((flavor) => (state.variants[creatureId]?.[flavor.id] ?? 0) > 0).length;
  return { owned, total: flavors.length };
}

export function glimmerKeyFor(creatureId: string, variantId?: string, mochiColorId?: string): string {
  if (mochiColorId) return `m:${mochiColorId}`;
  if (variantId) return `v:${creatureId}:${variantId}`;
  return `p:${creatureId}`;
}

const KNOWN_GLIMMER_KEYS = new Set<string>(
  albumSlots().map((slot) => {
    if (slot.kind === "pal") return glimmerKeyFor(slot.creatureId);
    if (slot.kind === "mochi") return glimmerKeyFor(MOCHI_ID, undefined, slot.colorId);
    return glimmerKeyFor(slot.creatureId, slot.variantId);
  }),
);

export function isGlimmerKey(key: string): boolean {
  return KNOWN_GLIMMER_KEYS.has(key);
}

export function hasGlimmer(state: CollectibleState, key: string): boolean {
  return state.glimmers.includes(key);
}

export function palHasGlimmer(state: CollectibleState, creatureId: string): boolean {
  if (creatureId === MOCHI_ID) return MOCHI_COLORS.some((color) => hasGlimmer(state, glimmerKeyFor(MOCHI_ID, undefined, color.id)));
  const flavors = PAL_VARIANTS[creatureId];
  if (flavors) return flavors.some((flavor) => hasGlimmer(state, glimmerKeyFor(creatureId, flavor.id)));
  return hasGlimmer(state, glimmerKeyFor(creatureId));
}

export function rollGlimmer(roll: number): boolean {
  return roll < GLIMMER_CHANCE;
}

export function rollFlavor(creatureId: string, roll: number): PalVariant | undefined {
  const flavors = PAL_VARIANTS[creatureId];
  if (!flavors || flavors.length === 0) return undefined;
  const index = Math.min(flavors.length - 1, Math.floor(roll * flavors.length));
  return flavors[index];
}

export function variantCraftCost(tier: keyof typeof VARIANT_CRAFT_COST): number {
  return VARIANT_CRAFT_COST[tier];
}

export function classicFlavor(creatureId: string): PalVariant | undefined {
  return variantById(creatureId, CLASSIC_VARIANT_ID);
}

export function mochiClassic(): MochiColor | undefined {
  return MOCHI_COLORS.find((color) => color.id === CLASSIC_MOCHI_ID);
}

/** Flavor counts to write into a save. An owned pal with no flavors yet keeps Classic. */
export function persistedVariants(state: CollectibleState): Record<string, Record<string, number>> | undefined {
  const next: Record<string, Record<string, number>> = {};
  for (const [creatureId, counts] of Object.entries(state.variants)) {
    const kept: Record<string, number> = {};
    for (const [flavorId, count] of Object.entries(counts)) {
      if (count > 0 && variantById(creatureId, flavorId)) kept[flavorId] = count;
    }
    if (Object.keys(kept).length > 0) next[creatureId] = kept;
  }
  for (const creatureId of Object.keys(PAL_VARIANTS)) {
    if ((state.creatures[creatureId]?.poses.length ?? 0) === 0) continue;
    if (!next[creatureId]) next[creatureId] = { [CLASSIC_VARIANT_ID]: 1 };
  }
  return Object.keys(next).length > 0 ? next : undefined;
}
