import type { Tier } from "@/config";

export const CRAFT_COST: Record<Tier, number> = {
  common: 150,
  rare: 300,
  epic: 600,
  legendary: 1200,
};

/** The everyday Mochi Bun bake that Wish Craft hands over. */
export const CLASSIC_MOCHI_ID = "vanilla";

export const ROOM_THEMES = [
  { id: "pastel", name: "Cozy Living Room", cost: 0, detail: "A squishy pink couch, a sunny window, and a little plant." },
  { id: "bakery", name: "Bakery Kitchen", cost: 250, detail: "A pastry-shop booth, cupcakes, and checkered trim." },
  { id: "starry", name: "Starry Cloud Room", cost: 300, detail: "A cloud sofa, a moon window, and twinkling stars." },
  { id: "garden", name: "Cozy Garden", cost: 300, detail: "A garden bench, flowers, and butterflies." },
  { id: "beach", name: "Sunset Beach Patio", cost: 300, detail: "A cabana daybed, palm leaves, and a sunset sky." },
  { id: "treehouse", name: "Treehouse Nook", cost: 300, detail: "A wooden loft couch, fairy lights, and a leafy window." },
  { id: "cabin", name: "Snowy Cabin Fireplace", cost: 350, detail: "A lodge sofa, a glowing hearth, and a snowy window." },
  { id: "rainbow", name: "Pastel Rainbow Loft", cost: 350, detail: "Rainbow cushions, floating hearts, and a dreamy sky." },
] as const;

export type RoomId = (typeof ROOM_THEMES)[number]["id"];

export const BONUS_BOX_CAP = 3;
export const BONUS_COUNTDOWN_MS = 2000;

/** A flavor the player already met the pal for. Commons (Mochi, Toastie) are ✦120; rares are ✦150. */
export const VARIANT_CRAFT_COST: Record<Tier, number> = {
  common: 120,
  rare: 150,
  epic: 150,
  legendary: 150,
};

export const STARDUST_PACKS = [
  { dust: 600, price: "$0.99" },
  { dust: 3500, price: "$4.99" },
  { dust: 8000, price: "$9.99" },
] as const;

export function roomById(id: string | undefined) {
  return ROOM_THEMES.find((room) => room.id === id);
}

export function isRoomId(id: string): id is RoomId {
  return ROOM_THEMES.some((room) => room.id === id);
}
