import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { logoArrival, logoPose } from '../../src/core/logo';
import { ASSETS, ENDING, GAME, TITLE } from '../../src/config/constants';

describe('the logo comes alive on a loop (logoPose)', () => {
    const keys = [[0, 'sit'], [100, 'blink'], [150, 'sit'], [400, 'hop', -3]] as const;

    it('holds each pose until the next key, with its dy', () => {
        expect(logoPose(keys, 0, 1000)).toEqual({ pose: 'sit', dy: 0 });
        expect(logoPose(keys, 99, 1000)).toEqual({ pose: 'sit', dy: 0 });
        expect(logoPose(keys, 100, 1000)).toEqual({ pose: 'blink', dy: 0 });
        expect(logoPose(keys, 149, 1000)).toEqual({ pose: 'blink', dy: 0 });
        expect(logoPose(keys, 400, 1000)).toEqual({ pose: 'hop', dy: -3 });
        expect(logoPose(keys, 999, 1000)).toEqual({ pose: 'hop', dy: -3 });
    });

    it('repeats every cycle', () => {
        for (const ms of [0, 120, 420, 700]) expect(logoPose(keys, ms + 3 * 1000, 1000)).toEqual(logoPose(keys, ms, 1000));
    });

    it("the title's timelines start at 0, run in order within the cycle and name poses the sheets have", () => {
        const { CAT, BIRD, CYCLE_MS } = TITLE.LOGO;
        for (const [timeline, frames] of [[CAT, ASSETS.LOGO.CAT.frames], [BIRD, ASSETS.BIRD.FRAME]] as const) {
            expect(timeline[0][0]).toBe(0);
            const at = timeline.map(k => k[0]);
            expect(at).toEqual([...at].sort((a, b) => a - b));
            expect(Math.max(...at)).toBeLessThan(CYCLE_MS);
            for (const k of timeline) expect(Object.keys(frames)).toContain(k[1]);
        }
    });
});

describe('the bird flies onto the logo (logoArrival)', () => {
    const a = { delayMs: 500, flightMs: 1000, from: { dx: -200, dy: -60 }, liftPx: 10 };

    it('is away until the delay, then flies in from `from` and lands on its spot', () => {
        expect(logoArrival(0, a)).toEqual({ phase: 'away', dx: -200, dy: -60, loopMs: 0 });
        expect(logoArrival(499, a).phase).toBe('away');
        const start = logoArrival(500, a);
        expect(start).toMatchObject({ phase: 'arriving', dx: -200, loopMs: 0 });
        expect(start.dy).toBeCloseTo(-60);
        let last = start;
        for (let ms = 550; ms < 1500; ms += 50) {
            const now = logoArrival(ms, a);
            expect(now.phase).toBe('arriving');
            expect(now.dx).toBeGreaterThan(last.dx);                    // always on toward its spot, from the left
            expect(Math.hypot(now.dx, now.dy)).toBeLessThan(Math.hypot(last.dx, last.dy) + a.liftPx);
            last = now;
        }
        expect(Math.abs(last.dx)).toBeLessThan(5);                      // eased into the spot
        expect(logoArrival(1500, a)).toEqual({ phase: 'perched', dx: 0, dy: 0, loopMs: 0 });
    });

    it('the loops start when it lands; with no arrival it sits there from the start', () => {
        expect(logoArrival(2700, a).loopMs).toBe(1200);
        expect(logoArrival(2700, null)).toEqual({ phase: 'perched', dx: 0, dy: 0, loopMs: 2700 });
    });

    it("the title's and the ending's flights start off the screen, top left", () => {
        for (const A of [TITLE.LOGO.ARRIVAL, ENDING.LOGO.ARRIVAL]) {
            for (const lang of ['sk', 'en'] as const) {
                const art = ASSETS.LOGO.ART[lang];
                const centre = A === TITLE.LOGO.ARRIVAL ? GAME.WIDTH / 2 : ENDING.COLUMN_X;
                const L = A === TITLE.LOGO.ARRIVAL ? TITLE.LOGO : ENDING.LOGO;
                const x = Math.round(centre - art.width / 2) + art.bird.x;
                const top = Math.max(L.TOP, L.BIRD_TOP + ASSETS.BIRD.frameHeight - 1 - art.bird.y) + art.bird.y - (ASSETS.BIRD.frameHeight - 1);
                const off = x + A.FROM.DX + ASSETS.BIRD.frameWidth <= 0 || top + A.FROM.DY + ASSETS.BIRD.frameHeight <= 0;
                expect(off, `${lang} from ${JSON.stringify(A.FROM)}`).toBe(true);
            }
        }
    });
});

describe('the logo art (tools/logo.mjs)', () => {
    /** Width and height from a PNG's header. */
    const size = (url: string) => {
        const b = readFileSync(`public/${url}`);
        return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
    };

    it('logoArt.ts matches the PNGs it was written with', () => {
        const { LOGO } = ASSETS;
        for (const lang of ['sk', 'en'] as const) {
            expect(size(LOGO[lang].url)).toEqual({ width: LOGO.ART[lang].width, height: LOGO.ART[lang].height });
            const { cat, bird } = LOGO.ART[lang];
            for (const p of [cat, bird]) {
                expect(p.x).toBeGreaterThanOrEqual(0);
                expect(p.x).toBeLessThan(LOGO.ART[lang].width);
                expect(p.y).toBeGreaterThanOrEqual(0);
            }
        }
        expect(size(LOGO.CAT.url)).toEqual({ width: LOGO.CAT.frameWidth * Object.keys(LOGO.CAT.frames).length, height: LOGO.CAT.frameHeight });
    });
});
