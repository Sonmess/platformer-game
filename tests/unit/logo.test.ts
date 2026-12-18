import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { logoPose } from '../../src/core/logo';
import { ASSETS, TITLE } from '../../src/config/constants';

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
