import { describe, it, expect } from 'vitest';
import { HOLLOW, SWARM } from '../../src/config/constants';
import { Swarm } from '../../src/core/swarm';
import { Hollow } from '../../src/core/hollow';

describe('the firefly\'s swarm at the night\'s end (M14 step 11)', () => {
    const centre = { x: 1000, y: 100 };

    it('is not there until it is called; then the fireflies fly in to a cloud round its middle', () => {
        const s = new Swarm(centre, SWARM);
        expect(s.dots()).toEqual([]);
        expect(s.lift).toBe(0);
        expect(s.arrive()).toBe(true);
        expect(s.arrive()).toBe(false);
        const first = s.dots();
        expect(first).toHaveLength(SWARM.COUNT);
        // At the start they are up over the trees, far from their places.
        expect(first[SWARM.COUNT - 1].x).toBeGreaterThan(centre.x + SWARM.SPREAD.X_PX);
        for (let t = 0; t < SWARM.ARRIVE_MS; t += 16) s.update(16);
        expect(s.gathered).toBe(1);
        for (const d of s.dots()) {
            expect(Math.abs(d.x - centre.x)).toBeLessThanOrEqual(SWARM.SPREAD.X_PX + SWARM.DRIFT.PX + 0.01);
            expect(Math.abs(d.y - centre.y)).toBeLessThanOrEqual(SWARM.SPREAD.Y_PX + SWARM.DRIFT.PX + 0.01);
            expect(d.glow).toBeGreaterThanOrEqual(0.4);
            expect(d.glow).toBeLessThanOrEqual(1);
        }
    });

    it('lifts the night once they have all come, over LIFT_MS', () => {
        const s = new Swarm(centre, SWARM);
        s.arrive();
        s.update(SWARM.ARRIVE_MS);
        expect(s.lift).toBe(0);
        s.update(SWARM.LIFT_MS / 2);
        expect(s.lift).toBeCloseTo(0.5, 5);
        s.update(SWARM.LIFT_MS);
        expect(s.lift).toBe(1);
    });

    it('a skipped scene: there at once, the night lifted', () => {
        const s = new Swarm(centre, SWARM);
        s.arrive(true);
        expect(s.gathered).toBe(1);
        expect(s.lift).toBe(1);
    });
});

describe('the hollow tree (M14 step 11)', () => {
    it('shows its fish only on a flash near the opening, and stays shown', () => {
        const h = new Hollow({ x: 500, y: 200 }, HOLLOW.REVEAL_PX);
        expect(h.holds({ x: 505, y: 195 }, HOLLOW.HOLD_PX)).toBe(true);
        expect(h.holds({ x: 540, y: 200 }, HOLLOW.HOLD_PX)).toBe(false);
        expect(h.flash({ x: 500 + HOLLOW.REVEAL_PX + 5, y: 200 })).toBe(false);
        expect(h.shown).toBe(false);
        expect(h.flash({ x: 520, y: 180 })).toBe(true);
        expect(h.shown).toBe(true);
        expect(h.flash({ x: 500, y: 200 })).toBe(false);        // already shown
    });
});
