import { describe, expect, it } from 'vitest';
import { FIREFLY, GLOW, NIGHT } from '../../src/config/constants';
import { Glow, glowPulse, nearCap } from '../../src/core/glow';

// Glowing mushrooms of the deep woods (M14 step 5): the firefly kindles them, they ease in and stay lit.

describe('a glowing mushroom', () => {
    it('is dark until kindled, eases in over KINDLE_MS, then stays lit; kindling again does nothing', () => {
        const g = new Glow(GLOW.KINDLE_MS);
        expect(g.phase).toBe('dark');
        expect(g.strength).toBe(0);
        expect(g.update(1000)).toBe(false);
        expect(g.phase).toBe('dark');
        expect(g.kindle()).toBe(true);
        expect(g.kindle()).toBe(false);
        g.update(GLOW.KINDLE_MS / 2);
        expect(g.phase).toBe('kindling');
        expect(g.strength).toBeCloseTo(0.5, 5);
        let became = false;
        for (let t = 0; t < GLOW.KINDLE_MS; t += 16) became = g.update(16) || became;
        expect(became).toBe(true);
        expect(g.phase).toBe('lit');
        expect(g.strength).toBe(1);
        expect(g.kindle()).toBe(false);
        expect(g.update(100000)).toBe(false);
        expect(g.strength).toBe(1);
    });

    it('is kindled by the firefly near its cap: one flying by above the cat reaches the mushrooms it walks past', () => {
        const ground = 240, catY = ground - 7;
        expect(nearCap(100, ground, GLOW.CAP_Y, 100, ground - GLOW.CAP_Y, GLOW.IGNITE_PX)).toBe(true);
        expect(nearCap(100, ground, GLOW.CAP_Y, 100 + GLOW.IGNITE_PX + 1, ground - GLOW.CAP_Y, GLOW.IGNITE_PX)).toBe(false);
        // The firefly at its spot by the cat, at the low end of its weave.
        const lowest = catY - FIREFLY.FOLLOW.ABOVE_PX - FIREFLY.WEAVE.Y_PX;
        expect(nearCap(100, ground, GLOW.CAP_Y, 100 + FIREFLY.FOLLOW.AHEAD_PX, lowest, GLOW.IGNITE_PX)).toBe(true);
    });

    it('pulses gently, out of step from one to the next; its light fits the baked light', () => {
        expect(glowPulse(0, 0, GLOW.LIGHT.PULSE, GLOW.LIGHT.PULSE_PERIOD_MS)).toBe(1);
        for (let ms = 0; ms < 5000; ms += 50) {
            const p = glowPulse(ms, 123, GLOW.LIGHT.PULSE, GLOW.LIGHT.PULSE_PERIOD_MS);
            expect(p).toBeGreaterThanOrEqual(1 - GLOW.LIGHT.PULSE - 1e-9);
            expect(p).toBeLessThanOrEqual(1 + GLOW.LIGHT.PULSE + 1e-9);
        }
        expect(glowPulse(500, 10, 0.1, 2000)).not.toBeCloseTo(glowPulse(500, 30, 0.1, 2000), 3);
        expect(GLOW.CHECKPOINT.RADIUS_PX * (1 + GLOW.LIGHT.PULSE)).toBeLessThanOrEqual(NIGHT.LIGHT_TEX.RADIUS_PX);
        expect(GLOW.CHECKPOINT.REACHED_PX).toBeLessThan(GLOW.CHECKPOINT.RADIUS_PX);
    });
});
