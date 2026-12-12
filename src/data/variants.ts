/**
 * Mini-set flavors. Mochi Bun stays on its own 20-color list.
 * Classic is the original pose-1 sprite, so older saves that already met
 * the pal keep that flavor when the save is opened.
 */
export type PalVariant = {
  id: string;
  name: string;
  /** Key in creatureArt. Classic points at the existing look-1 sprite. */
  art: string;
  classic?: boolean;
};

export const CLASSIC_VARIANT_ID = "classic";

export const PAL_VARIANTS: Record<string, readonly PalVariant[]> = {
  sorbet: [
    { id: CLASSIC_VARIANT_ID, name: "Classic", art: "sorbet-1", classic: true },
    { id: "mango", name: "Mango", art: "sorbet-mango" },
    { id: "matcha", name: "Matcha", art: "sorbet-matcha" },
    { id: "berry", name: "Berry Swirl", art: "sorbet-berry" },
  ],
  "bubbles-the-axolotl": [
    { id: CLASSIC_VARIANT_ID, name: "Classic Pink", art: "bubbles-the-axolotl-1", classic: true },
    { id: "gold", name: "Golden", art: "bubbles-gold" },
    { id: "blue", name: "Sky Blue", art: "bubbles-blue" },
    { id: "galaxy", name: "Galaxy", art: "bubbles-galaxy" },
  ],
  toastie: [
    { id: CLASSIC_VARIANT_ID, name: "Classic Golden", art: "toastie-1", classic: true },
    { id: "cinnamon", name: "Cinnamon Swirl", art: "toastie-cinnamon" },
    { id: "toasted", name: "Extra-Toasty", art: "toastie-toasted" },
  ],
  "marsh-mellow": [
    { id: CLASSIC_VARIANT_ID, name: "Classic Vanilla", art: "marsh-mellow-1", classic: true },
    { id: "strawberry", name: "Strawberry", art: "marsh-mellow-strawberry" },
    { id: "smore", name: "Toasted S'more", art: "marsh-mellow-smore" },
  ],
};

export function variantsOf(creatureId: string): readonly PalVariant[] | undefined {
  return PAL_VARIANTS[creatureId];
}

export function variantById(creatureId: string, variantId: string): PalVariant | undefined {
  return PAL_VARIANTS[creatureId]?.find((variant) => variant.id === variantId);
}
