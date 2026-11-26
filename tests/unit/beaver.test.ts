import { describe, expect, it } from 'vitest';
import { Beaver, meowReaches } from '../../src/core/beaver';

const feel = { SPEED: 60, DIVE_MS: 2500, WARN_MS: 600 };

describe('the beaver', () => {
    it('swims back and forth across its stretch of the river', () => {
        const b = new Beaver(0, 200, 1000, feel);
        expect(b.x).toBeCloseTo(-100, 6);
        const xs: number[] = [];
        for (let t = 0; t <= 8000; t += 100) { b.update(100, t, false); xs.push(b.x); }
        expect(Math.min(...xs)).toBeCloseTo(-100, 0);
        expect(Math.max(...xs)).toBeCloseTo(100, 0);
        b.update(16, 1000, false);
        expect(b.dir).toBe(1);
        b.update(16, 200 / 60 * 1000 + 500, false);
        expect(b.dir).toBe(-1);
        expect(b.harmful).toBe(true);
    });

    it('a meow sends it under: harmless and still, bubbles near the end, up again where it went down', () => {
        const b = new Beaver(0, 200, 1000, feel);
        b.update(16, 1000, false);
        const x = b.x;
        b.scare();
        expect(b.diving).toBe(true);
        expect(b.harmful).toBe(false);
        b.update(1000, 2000, false);
        expect(b.x).toBe(x);
        expect(b.surfacing).toBe(false);
        b.update(1000, 3000, false);
        expect(b.surfacing).toBe(true);
        expect(b.update(600, 3600, false).surfaced).toBe(true);
        expect(b.harmful).toBe(true);
    });

    it('stays under while the boat is right on top of it', () => {
        const b = new Beaver(0, 200, 1000, feel);
        b.scare();
        expect(b.update(3000, 3000, true).surfaced).toBe(false);
        expect(b.diving).toBe(true);
        expect(b.update(16, 3016, false).surfaced).toBe(true);
    });

    it('beavers with another phase are elsewhere at the same time', () => {
        const a = new Beaver(0, 200, 1000, feel), b = new Beaver(0, 200, 1000, feel, 100);
        a.update(16, 500, false); b.update(16, 500, false);
        expect(a.x).not.toBeCloseTo(b.x, 0);
    });
});

describe('a meow from the boat', () => {
    it('reaches things up to its range ahead, and a little behind', () => {
        expect(meowReaches(1000, 1200, 260, 20)).toBe(true);
        expect(meowReaches(1000, 1300, 260, 20)).toBe(false);
        expect(meowReaches(1000, 990, 260, 20)).toBe(true);
        expect(meowReaches(1000, 950, 260, 20)).toBe(false);
    });
});
