import { describe, expect, it } from 'vitest';
import { RAINBOW_TRAIL, BADGES, SKINS } from '../../src/config/constants';
import { Trail, bandOffset, trailAlpha, trailing } from '../../src/core/rainbow';
import { SKIN_IDS } from '../../src/core/skins';

describe('the rainbow cat (M18, 2026-12-20)', () => {
    it('is the reward of finding every golden fish, a skin of its own colours', () => {
        expect(BADGES.REWARD['all-fish']).toBe('rainbow');
        expect(SKIN_IDS).toContain('rainbow');
        expect(SKINS.rainbow.fur).not.toBe(SKINS.grey.fur);
    });

    it('trails while running or in the air, not standing or creeping', () => {
        const min = RAINBOW_TRAIL.MIN_SPEED;
        expect(trailing(0, true, min)).toBe(false);
        expect(trailing(min / 2, true, min)).toBe(false);
        expect(trailing(-(min + 1), true, min)).toBe(true);
        expect(trailing(0, false, min)).toBe(true);
    });

    it('keeps points newest first while trailing; a point goes after its life, standing still lets them all go', () => {
        const t = new Trail(400);
        t.step({ x: 0, y: 0, t: 0 }, true);
        t.step({ x: 5, y: 0, t: 100 }, true);
        t.step({ x: 10, y: 0, t: 300 }, true);
        expect(t.points.map(p => p.x)).toEqual([10, 5, 0]);
        t.step({ x: 12, y: 0, t: 450 }, false);              // stopped: nothing new, the first point (450 ms old) is gone
        expect(t.points.map(p => p.x)).toEqual([10, 5]);
        t.step({ x: 12, y: 0, t: 800 }, false);
        expect(t.points).toEqual([]);
        t.step({ x: 1, y: 0, t: 900 }, true);
        t.clear();
        expect(t.points).toEqual([]);
    });

    it('steps the bands a pixel down every other STEP_PX columns, also left of the origin', () => {
        const s = RAINBOW_TRAIL.STEP_PX;
        expect([0, s - 1, s, 2 * s - 1, 2 * s].map(x => bandOffset(x, s))).toEqual([0, 0, 1, 1, 0]);
        expect([-1, -s, -s - 1].map(x => bandOffset(x, s))).toEqual([1, 1, 0]);
    });

    it('fades from full to 1 - FADE over its life, never below', () => {
        const { LIFE_MS: life, FADE: fade } = RAINBOW_TRAIL;
        expect(trailAlpha(0, life, fade)).toBe(1);
        expect(trailAlpha(life / 2, life, fade)).toBeCloseTo(1 - fade / 2);
        expect(trailAlpha(life * 3, life, fade)).toBeCloseTo(1 - fade);
    });
});
