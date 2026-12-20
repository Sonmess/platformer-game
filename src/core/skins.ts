// Cats of other colours (M18, ADR 0024): a skin swaps the cat's own colours in every picture of it, pixel by pixel.
// Phaser-free; unit-tested in tests/unit/skins.test.ts. src/systems/skins.ts applies it to the game's textures.

/** The skins, in the order the Rewards page lists them; grey is the cat as drawn (always worn when nothing else is). */
export const SKIN_IDS = ['grey', 'ginger', 'brown', 'siamese', 'tuxedo', 'rainbow'] as const;
export type SkinId = typeof SKIN_IDS[number];
export const isSkinId = (id: unknown): id is SkinId => SKIN_IDS.includes(id as SkinId);

/**
 * The cat's colours as `tools/sprites.mjs` draws it (PALETTE g d w p e; `chase.mjs` the same), plus the chest of the cat
 * in the boat (`river.mjs` FUR.w): fur, stripes, chest and paws, inside the ears and nose, eyes.
 */
export interface CatColors
{
    fur: string;
    stripes: string;
    chest: string;
    ears: string;
    eyes: string;
    /** The chest of the cat in the boat (a shade darker than `chest` in the default). */
    boatChest: string;
}

/** '#rrggbb' → [r, g, b]. */
export function rgb (hex: string): [number, number, number]
{
    const n = Number.parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** The colour swaps from the drawn cat to `to`, as 0xRRGGBB → [r, g, b] (only the colours that change). */
export function colorMap (from: CatColors, to: CatColors): Map<number, [number, number, number]>
{
    const map = new Map<number, [number, number, number]>();
    for (const k of Object.keys(from) as (keyof CatColors)[]) {
        if (from[k].toLowerCase() === to[k].toLowerCase()) continue;
        map.set(Number.parseInt(from[k].slice(1), 16), rgb(to[k]));
    }
    return map;
}

/**
 * Recolours RGBA pixels in place: every opaque pixel of a colour in `map` gets the new colour (alpha kept). Returns how
 * many changed.
 */
export function recolor (pixels: Uint8ClampedArray | Uint8Array, map: ReadonlyMap<number, readonly [number, number, number]>): number
{
    let changed = 0;
    if (map.size === 0) return 0;
    for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3] === 0) continue;
        const to = map.get((pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2]);
        if (!to) continue;
        pixels[i] = to[0];
        pixels[i + 1] = to[1];
        pixels[i + 2] = to[2];
        changed++;
    }
    return changed;
}
