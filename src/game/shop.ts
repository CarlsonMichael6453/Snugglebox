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
  { id: "pastel", name: "Cozy Pastel", cost: 0, detail: "Soft clouds and a rosy shelf." },
  { id: "bakery", name: "Bakery Kitchen", cost: 250, detail: "Frosting swirls, sprinkles, and a warm counter." },
  { id: "starry", name: "Starry Cloud Room", cost: 300, detail: "A moon, sleepy clouds, and little stars." },
  { id: "garden", name: "Cozy Garden", cost: 300, detail: "Flowers, leaves, and a sunny wooden shelf." },
] as const;

export type RoomId = (typeof ROOM_THEMES)[number]["id"];

export const BONUS_BOX_CAP = 3;
export const BONUS_COUNTDOWN_MS = 2000;

export const STARDUST_PACKS = [
  { dust: 500, price: "$0.99" },
  { dust: 1500, price: "$2.49" },
  { dust: 3000, price: "$4.99" },
] as const;

export function roomById(id: string | undefined) {
  return ROOM_THEMES.find((room) => room.id === id);
}

export function isRoomId(id: string): id is RoomId {
  return ROOM_THEMES.some((room) => room.id === id);
}
