import { describe, expect, it } from 'vitest';
import { BirdFlight, BirdWait, flightMs } from '../../src/core/birdFlight';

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

describe('BirdWait (M15 step 9: the bird waiting for the cat on the way up)', () => {
    const opts = { nearX: 96, nearY: 120, chirpMs: 500 };

    it('sits while the cat is far, or there is no cat to wait for (a scene, dying)', () => {
        const w = new BirdWait(perch, opts);
        expect(w.update(16, null)).toBeNull();
        expect(w.update(16, { x: perch.x - 97, y: perch.y })).toBeNull();          // too far across
        expect(w.update(16, { x: perch.x, y: perch.y + 121 })).toBeNull();         // far below
        expect(w.phase).toBe('waiting');
    });

    it('the cat comes near: a chirp, then CHIRP_MS later off (once)', () => {
        const w = new BirdWait(perch, opts);
        expect(w.update(16, { x: perch.x - 90, y: perch.y + 100 })).toBe('chirp');
        expect(w.update(400, null)).toBeNull();                                    // it goes on even if the cat is gone now
        expect(w.update(100, null)).toBe('off');
        expect(w.phase).toBe('done');
        expect(w.update(1000, { x: perch.x, y: perch.y })).toBeNull();
    });

    it('a long flight to the next perch takes longer, never less than the usual flight', () => {
        expect(flightMs(320, 0, 320, 1400)).toBe(1400);
        expect(flightMs(600, -800, 320, 1400)).toBe(3125);
    });

    it('flies off to where it is told (the next perch): ends there, facing that way', () => {
        const b = new BirdFlight(perch, { ...timing, leaveTo: { dx: -400, dy: -200 } }, true);
        b.leave();
        expect(b.facing).toBe(-1);
        b.update(timing.leaveMs - 1);
        expect(b.x).toBeCloseTo(perch.x - 400, -1);
        expect(b.y).toBeLessThan(perch.y - 150);
        expect(b.update(1)).toBe('gone');
    });
});
