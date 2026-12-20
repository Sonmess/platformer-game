import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { colorMap, recolor, rgb, SKIN_IDS, isSkinId } from '../../src/core/skins';
import { badgeFor, unlockedSkins } from '../../src/core/badges';
import { BADGES, SKINS } from '../../src/config/constants';

/** A colour of a palette written in a tool as `<char>: '#rrggbb'` (sprites.mjs PALETTE, chase.mjs / river.mjs FUR). */
function toolColor (file: string, block: RegExp, char: string): string
{
    const src = readFileSync(`tools/${file}`, 'utf8');
    const part = src.match(block)?.[0] ?? '';
    const m = part.match(new RegExp(`\\b${char}:\\s*'(#[0-9a-fA-F]{6})'`));
    if (!m) throw new Error(`${file}: no colour ${char}`);
    return m[1].toLowerCase();
}

describe('skins (M18)', () => {
    it('the grey cat is the cat the tools draw (else a skin would miss pixels)', () => {
        const palette = /const PALETTE = \{[\s\S]*?\n\};/;
        const g = SKINS.grey;
        expect([g.fur, g.stripes, g.chest, g.ears, g.eyes]).toEqual(['g', 'd', 'w', 'p', 'e'].map(c => toolColor('sprites.mjs', palette, c)));
        const chase = /const FUR = \{[^}]*\}/;
        expect([g.fur, g.stripes, g.chest, g.ears, g.eyes]).toEqual(['g', 'd', 'w', 'p', 'e'].map(c => toolColor('chase.mjs', chase, c)));
        expect([g.fur, g.stripes, g.boatChest, g.ears]).toEqual(['g', 'd', 'w', 'p'].map(c => toolColor('river.mjs', chase, c)));
    });

    it('every skin has all its colours, and they differ from the grey cat\'s', () => {
        for (const id of SKIN_IDS) {
            for (const hex of Object.values(SKINS[id])) expect(hex).toMatch(/^#[0-9a-f]{6}$/);
            if (id !== 'grey') expect(colorMap(SKINS.grey, SKINS[id]).size).toBeGreaterThan(3);
        }
        expect(colorMap(SKINS.grey, SKINS.grey).size).toBe(0);
        expect(isSkinId('ginger')).toBe(true);
        expect(isSkinId('black')).toBe(false);
    });

    it('recolours exact colours only, keeping alpha and leaving see-through pixels alone', () => {
        const fur = rgb(SKINS.grey.fur);
        const px = new Uint8ClampedArray([...fur, 255, ...fur, 0, 10, 20, 30, 255, ...rgb(SKINS.grey.eyes), 128]);
        expect(recolor(px, colorMap(SKINS.grey, SKINS.ginger))).toBe(2);
        expect([...px]).toEqual([...rgb(SKINS.ginger.fur), 255, ...fur, 0, 10, 20, 30, 255, ...rgb(SKINS.ginger.eyes), 128]);
    });

    it('a cat is worn only once its badge is earned; grey always', () => {
        const rewards = BADGES.REWARD;
        expect(unlockedSkins([], rewards, SKIN_IDS, 'grey')).toEqual(['grey']);
        expect(unlockedSkins(['home-hard', 'bear-clean', 'first-fish'], rewards, SKIN_IDS, 'grey')).toEqual(['grey', 'ginger', 'tuxedo']);
        expect(badgeFor('siamese', rewards)).toBe('home-normal');
        expect(badgeFor('grey', rewards)).toBeNull();
        expect(Object.values(rewards).sort()).toEqual(SKIN_IDS.filter(s => s !== 'grey').sort());      // every cat has its badge
    });
});
