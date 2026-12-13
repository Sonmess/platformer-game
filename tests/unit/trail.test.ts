import { describe, expect, it } from 'vitest';
import { Trail } from '../../src/core/trail';
import { SLED_FX } from '../../src/config/constants';
import { fadeAlpha } from '../../src/core/dawn';

// The sled's track in the snow and the layers fading over part of the ride (M16 step 8).
describe('the sled\'s track', () => {
    it('keeps points SPACING apart, the last MAX of them; a lift or a long step starts a new stretch', () => {
        const t = new Trail(3, 5, 24);
        for (let x = 0; x <= 10; x++) t.add(x, 100);
        expect(t.points.map(p => p.x)).toEqual([0, 3, 6, 9]);
        expect(t.points[0].gap).toBe(true);
        expect(t.points.slice(1).every(p => !p.gap)).toBe(true);
        t.lift();
        t.add(10, 90);                                  // back down after a jump: no line across the air
        expect(t.points.at(-1)).toEqual({ x: 10, y: 90, gap: true });
        t.add(200, 100);                                // teleported / respawned
        expect(t.points.at(-1)!.gap).toBe(true);
        expect(t.points).toHaveLength(5);              // the oldest dropped
        t.clear();
        expect(t.points).toHaveLength(0);
    });

    it('the tuning: a track point at least every few px, a step between frames at top speed is no gap', () => {
        expect(SLED_FX.TRAIL.SPACING_PX).toBeLessThan(SLED_FX.TRAIL.MAX_STEP_PX);
        expect(22 * 16 / 30).toBeLessThan(SLED_FX.TRAIL.MAX_STEP_PX);      // 22 tiles/s at 30 FPS
    });
});

describe('a layer fading over part of the ride', () => {
    it('in: 0 before from, 1 after to, eased between; out the other way', () => {
        const f = { from: 0.8, to: 1 };
        expect(fadeAlpha(0, f)).toBe(0);
        expect(fadeAlpha(0.8, f)).toBe(0);
        expect(fadeAlpha(0.9, f)).toBeCloseTo(0.5, 5);
        expect(fadeAlpha(1, f)).toBe(1);
        expect(fadeAlpha(0.85, f)).toBeLessThan(0.25);
        expect(fadeAlpha(0.9, { ...f, out: true })).toBeCloseTo(0.5, 5);
        expect(fadeAlpha(0, { ...f, out: true })).toBe(1);
    });
});
