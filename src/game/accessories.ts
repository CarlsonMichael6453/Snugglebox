export const BOND_MAX = 5;

export const ACCESSORIES = [
  { id: "tiny-bow", name: "Tiny Bow", hearts: 1 },
  { id: "mini-sprout", name: "Mini Sprout", hearts: 2 },
  { id: "cozy-scarf", name: "Cozy Scarf", hearts: 3 },
  { id: "heart-glasses", name: "Heart Glasses", hearts: 4 },
  { id: "star-crown", name: "Star Crown", hearts: 5 },
] as const;

export type AccessoryId = (typeof ACCESSORIES)[number]["id"];

export const SHELF_MAX = 5;

export function accessoryById(id: string | undefined): (typeof ACCESSORIES)[number] | undefined {
  return ACCESSORIES.find((item) => item.id === id);
}

export function isAccessoryId(id: string): id is AccessoryId {
  return ACCESSORIES.some((item) => item.id === id);
}

/** Hearts already filled unlock every accessory up to that milestone. */
export function accessoryUnlocked(id: string, hearts: number): boolean {
  const item = accessoryById(id);
  return Boolean(item) && hearts >= item!.hearts;
}
