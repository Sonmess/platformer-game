import { describe, expect, it } from 'vitest';
import { CHASE } from '../../src/config/constants';
import { RootBats, batsOnRoot, meowReachesBats } from '../../src/core/rootBats';

const T = CHASE.ROOT_BATS;

describe('bats on a root (2026-12-18)', () => {
    it('sit along the whole root, about one every EVERY_PX, inside its ends, the same every time', () => {
        const seats = batsOnRoot(120, T.EVERY_PX, 3);
        expect(seats.length).toBe(Math.round(120 / T.EVERY_PX));
        for (const x of seats) expect(Math.abs(x)).toBeLessThan(60);
        expect([...seats].sort((a, b) => a - b)).toEqual(seats);
        expect(batsOnRoot(120, T.EVERY_PX, 3)).toEqual(seats);
        expect(batsOnRoot(10, T.EVERY_PX, 3)).toHaveLength(1);
    });

    it('make the root too tall to jump while they sit there', () => {
        expect(T.BLOCK_HEIGHT).toBeGreaterThan(CHASE.HOP.HEIGHT_PX);
        expect(CHASE.OBSTACLE.ROOT.HEIGHT).toBeLessThan(CHASE.HOP.HEIGHT_PX);
    });

    it('a meow reaches them about a second ahead at the base speed, not from behind them', () => {
        expect(T.REACH_PX / CHASE.SPEED).toBeGreaterThan(0.8);
        expect(meowReachesBats(0, T.REACH_PX, T.REACH_PX, T.BEHIND_PX)).toBe(true);
        expect(meowReachesBats(0, T.REACH_PX + 1, T.REACH_PX, T.BEHIND_PX)).toBe(false);
        expect(meowReachesBats(T.BEHIND_PX + 1, 0, T.REACH_PX, T.BEHIND_PX)).toBe(false);
    });

    it('scared once, they fly off one after another, back over the cat (away from the eye), rising, then are gone', () => {
        const b = new RootBats(T);
        expect(b.blocks).toBe(true);
        expect(b.flight(0, 5, 1)).toBeNull();
        expect(b.scare()).toBe(true);
        expect(b.scare()).toBe(false);
        expect(b.blocks).toBe(false);
        b.update(T.FLIGHT.MS / 2);
        const mid = b.flight(2, 5, 1)!, edge = b.flight(0, 5, 1)!;
        expect(mid.dz).toBeLessThan(edge.dz);           // the middle one went first: further back
        expect(mid.dz).toBeLessThan(0);
        expect(mid.dh).toBeGreaterThan(0);
        b.update(T.FLIGHT.MS + T.FLIGHT.STAGGER_MS * 8);
        expect(b.phase).toBe('gone');
        expect(b.flight(2, 5, 1)).toBeNull();
        b.reset();
        expect(b.blocks).toBe(true);
    });
});
