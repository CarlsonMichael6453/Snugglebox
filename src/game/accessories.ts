export const BOND_MAX = 5;

export const ACCESSORIES = [
  { id: "tiny-bow", name: "Tiny Bow", hearts: 1 },
  { id: "mini-sprout", name: "Mini Sprout", hearts: 2 },
  { id: "cozy-scarf", name: "Cozy Scarf", hearts: 3 },
  { id: "heart-glasses", name: "Heart Glasses", hearts: 4 },
  { id: "star-crown", name: "Star Crown", hearts: 5 },
] as const;

export type AccessoryId = (typeof ACCESSORIES)[number]["id"];

export const SHOP_ACCESSORIES = [
  { id: "flower-crown", name: "Flower Crown", cost: 120 },
  { id: "tiny-headphones", name: "Tiny Headphones", cost: 120 },
  { id: "angel-halo", name: "Angel Halo", cost: 120 },
  { id: "cozy-beanie", name: "Cozy Beanie", cost: 120 },
] as const;

export type ShopAccessoryId = (typeof SHOP_ACCESSORIES)[number]["id"];

export const SHELF_MAX = 5;
export const SHELF_MAX_WITH_PASS = 6;

export function shelfLimit(cozyPass: boolean): number {
  return cozyPass ? SHELF_MAX_WITH_PASS : SHELF_MAX;
}

export function accessoryById(id: string | undefined): (typeof ACCESSORIES)[number] | undefined {
  return ACCESSORIES.find((item) => item.id === id);
}

export function isAccessoryId(id: string): id is AccessoryId {
  return ACCESSORIES.some((item) => item.id === id);
}

export function isShopAccessory(id: string): id is ShopAccessoryId {
  return SHOP_ACCESSORIES.some((item) => item.id === id);
}

export function isWearable(id: string): boolean {
  return isAccessoryId(id) || isShopAccessory(id);
}

/** Hearts already filled unlock every bond accessory up to that milestone. */
export function accessoryUnlocked(id: string, hearts: number): boolean {
  const item = accessoryById(id);
  return Boolean(item) && hearts >= item!.hearts;
}

/** Bond pieces need hearts. Shop pieces need to have been bought. */
export function canWearAccessory(id: string, hearts: number, cosmetics: readonly string[]): boolean {
  if (isShopAccessory(id)) return cosmetics.includes(id);
  return accessoryUnlocked(id, hearts);
}
