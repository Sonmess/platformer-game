import { describe, expect, it } from 'vitest';
import { BirdFlight } from '../../src/core/birdFlight';

const timing = { arriveMs: 1000, leaveMs: 800, arriveFrom: { dx: 200, dy: -100 }, leaveTo: { dx: 300, dy: -150 }, liftPx: 10 };
const perch = { x: 500, y: 240 };

describe('BirdFlight', () => {
    it('present: sits on its perch, facing the way it came from (in from the right = facing left)', () => {
        const b = new BirdFlight(perch, timing, true);
        expect(b.phase).toBe('perched');
        expect(b.visible).toBe(true);
        expect(b.flying).toBe(false);
        expect([b.x, b.y]).toEqual([500, 240]);
        expect(b.facing).toBe(-1);
    });

    it('away until it arrives: flies in along a curve, eases into the perch, then sits', () => {
        const b = new BirdFlight(perch, timing, false);
        expect(b.visible).toBe(false);
        b.arrive();
        expect(b.phase).toBe('arriving');
        expect([b.x, b.y]).toEqual([700, 140]);         // starts where it came from
        b.update(500);
        expect(b.x).toBeGreaterThan(500);
        expect(b.x).toBeLessThan(600);                   // eased out: more than half the way in half the time
        expect(b.y).toBeLessThan(240);
        expect(b.update(499)).toBeNull();
        expect(b.update(1)).toBe('perched');
        expect([b.x, b.y]).toEqual([500, 240]);
        b.arrive();                                     // only from away
        expect(b.phase).toBe('perched');
    });

    it('flies off from the perch, gathering speed, faces the way it goes, and is gone', () => {
        const b = new BirdFlight(perch, timing, true);
        b.leave();
        expect(b.phase).toBe('leaving');
        expect(b.facing).toBe(1);
        b.update(400);
        expect(b.x - 500).toBeLessThan(300 / 2);        // eased in: less than half the way in half the time
        expect(b.update(400)).toBe('gone');
        expect(b.visible).toBe(false);
        expect([b.x, b.y]).toEqual([800, 90]);
    });

    it('a skipped scene: `now` puts it where the scene would leave it', () => {
        const away = new BirdFlight(perch, timing, false);
        away.arrive(true);
        expect(away.phase).toBe('perched');
        away.leave(true);
        expect(away.phase).toBe('gone');
        const flying = new BirdFlight(perch, timing, true);
        flying.leave();
        flying.update(100);
        flying.leave(true);                              // a skip while it is already on its way
        expect(flying.phase).toBe('gone');
        const never = new BirdFlight(perch, timing, false);
        never.leave();                                   // told to leave before it came: simply never shows
        expect(never.phase).toBe('gone');
        expect(never.visible).toBe(false);
    });
});
